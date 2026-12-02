const NOTION_VERSION = '2025-09-03';
const CLIENTS_DATA_SOURCE_ID = '36770d91-fdac-4823-9cb0-d53ebc57e5a9';
const PROPOSALS_DATA_SOURCE_ID = '42a77e31-093c-815b-9651-000b91040151';

async function notion(path, options = {}) {
  const token = process.env.NOTION_API_KEY;
  if (!token) throw new Error('NOTION_API_KEY não configurada na Vercel');
  const response = await fetch('https://api.notion.com/v1' + path, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + token,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('Notion API error', response.status, payload.code || '', payload.message || '');
    const err = new Error(payload.message || 'Falha ao acessar o Notion');
    err.status = response.status;
    throw err;
  }
  return payload;
}

function titleFromPage(page) {
  const properties = page.properties || {};
  for (const property of Object.values(properties)) {
    if (property && property.type === 'title') {
      return (property.title || []).map(part => part.plain_text || '').join('');
    }
  }
  return 'Cliente sem nome';
}

function serviceFromData(data) {
  const type = String(data.projectType || '').toLowerCase();
  if (type.includes('embal')) return 'Design de embalagem';
  if (type.includes('ilustra')) return 'Ilustração';
  if (type.includes('social') || type.includes('mídia')) return 'Redes sociais';
  if (type.includes('web') || type.includes('site')) return 'Web design';
  if (type.includes('identidade') || type.includes('marca') || type.includes('branding')) return 'Identidade visual';
  return 'Outro';
}

function amountFromData(data) {
  const raw = String(data.investmentPrice || '').replace(/[^0-9,.-]/g, '').trim();
  if (!raw) return undefined;
  let normalized = raw;
  if (raw.includes(',')) normalized = raw.replace(/\./g, '').replace(',', '.');
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0 ? amount : undefined;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET' && req.query.action === 'clients') {
      const result = await notion('/data_sources/' + CLIENTS_DATA_SOURCE_ID + '/query', {
        method: 'POST',
        body: JSON.stringify({ page_size: 100, sorts: [{ property: 'Cliente', direction: 'ascending' }] })
      });
      const clients = (result.results || []).map(page => ({
        id: page.id,
        name: titleFromPage(page),
        email: page.properties?.['E-mail']?.email || '',
        status: page.properties?.['Status']?.status?.name || page.properties?.['Status']?.select?.name || ''
      }));
      return res.status(200).json({ clients, has_more: !!result.has_more });
    }

    if ((req.method === 'POST' || req.method === 'PATCH') && (req.query.action === 'create-proposal' || req.query.action === 'sync-proposal')) {
      const body = req.body || {};
      const data = body.data;
      if (!data || typeof data !== 'object') return res.status(400).json({ error: 'Dados da proposta inválidos' });
      const isSync = req.query.action === 'sync-proposal';
      const pageId = String(body.notionPageId || '');
      if (isSync && !/^[0-9a-f-]{36}$/i.test(pageId)) return res.status(400).json({ error: 'ID da página do Notion inválido.' });
      const properties = {
        Proposta: { title: [{ text: { content: (String(data.client || 'Cliente') + ' — ' + String(data.projectType || 'Proposta')).slice(0, 1800) } }] },
        Serviço: { select: { name: serviceFromData(data) } },
        'ID no editor': { rich_text: [{ text: { content: String(body.proposalId || '').slice(0, 1800) } }] },
        'Link do editor': { url: typeof body.editorUrl === 'string' && body.editorUrl.startsWith('https://') ? body.editorUrl : null }
      };
      const amount = amountFromData(data);
      if (amount !== undefined) properties['Valor proposto'] = { number: amount };
      if (!isSync) {
        properties['Status da proposta'] = { status: { name: 'Rascunho' } };
        properties.Observações = { rich_text: [{ text: { content: 'Criada pelo Editor de Propostas REOLO.' } }] };
        if (typeof body.clientId === 'string' && /^[0-9a-f-]{36}$/i.test(body.clientId)) {
          properties.Cliente = { relation: [{ id: body.clientId }] };
        }
      }
      const page = isSync
        ? await notion('/pages/' + pageId, { method: 'PATCH', body: JSON.stringify({ properties }) })
        : await notion('/pages', {
            method: 'POST',
            body: JSON.stringify({
              parent: { type: 'data_source_id', data_source_id: PROPOSALS_DATA_SOURCE_ID },
              properties
            })
          });
      return res.status(isSync ? 200 : 201).json({ id: page.id, url: page.url, title: titleFromPage(page), synced: isSync });
    }

    res.setHeader('Allow', 'GET, POST, PATCH');
    return res.status(405).json({ error: 'Método não permitido' });
  } catch (error) {
    const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 500;
    return res.status(status).json({
      error: status === 401 ? 'A chave do Notion é inválida ou expirou.' :
        status === 403 ? 'A integração não tem acesso à base. Confira as conexões no Notion.' :
        status === 404 ? 'Não foi possível encontrar a base do Notion. Confira os IDs e as permissões.' :
        'Não foi possível concluir a operação com o Notion.'
    });
  }
}

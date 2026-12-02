import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
let schemaReady;
async function ensureSchema(){
  if(!schemaReady) schemaReady=sql`CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await schemaReady;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{
    await ensureSchema();
    if(req.method==='POST'){
      const id=crypto.randomUUID();
      const data=req.body?.data;
      if(!data || typeof data!=='object') return res.status(400).json({error:'Dados inválidos'});
      await sql`INSERT INTO proposals (id,data) VALUES (${id},${JSON.stringify(data)}::jsonb)`;
      return res.status(201).json({id});
    }
    const id=typeof req.query.id==='string'?req.query.id:'';
    if(!id) return res.status(400).json({error:'ID obrigatório'});
    if(req.method==='GET'){
      const rows=await sql`SELECT id,data,created_at,updated_at FROM proposals WHERE id=${id} LIMIT 1`;
      if(!rows.length)return res.status(404).json({error:'Proposta não encontrada'});
      return res.status(200).json(rows[0]);
    }
    if(req.method==='PUT'){
      const data=req.body?.data;
      if(!data || typeof data!=='object')return res.status(400).json({error:'Dados inválidos'});
      const rows=await sql`UPDATE proposals SET data=${JSON.stringify(data)}::jsonb, updated_at=NOW() WHERE id=${id} RETURNING id,updated_at`;
      if(!rows.length)return res.status(404).json({error:'Proposta não encontrada'});
      return res.status(200).json(rows[0]);
    }
    if(req.method==='DELETE'){
      await sql`DELETE FROM proposals WHERE id=${id}`;
      return res.status(204).end();
    }
    res.setHeader('Allow','GET, POST, PUT, DELETE');
    return res.status(405).json({error:'Método não permitido'});
  }catch(error){
    console.error('Proposals API error',error);
    return res.status(500).json({error:'Erro interno ao acessar as propostas'});
  }
}
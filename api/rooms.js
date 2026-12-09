import { neon } from '@neondatabase/serverless';
const sql = neon(process.env.DATABASE_URL);
const CODE = /^[A-Z]{1,4}$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      await sql`DELETE FROM rooms WHERE updated_at < now() - interval '40 seconds'`;
      const rows = await sql`SELECT code, players, max, phase, mode FROM rooms ORDER BY updated_at DESC LIMIT 30`;
      return res.status(200).json({ rooms: rows });
    }
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const code = String(b.code || '').toUpperCase();
    if (!CODE.test(code)) return res.status(400).json({ error: 'code' });
    if (req.method === 'POST') {
      const players = Math.max(0, Math.min(8, b.players | 0));
      const phase = ['lobby', 'build', 'play', 'end'].includes(b.phase) ? b.phase : 'lobby';
      const mode = String(b.mode || '').slice(0, 24);
      const peer = String(b.peer || '').slice(0, 64);
      await sql`INSERT INTO rooms (code, peer, players, max, phase, mode, updated_at)
        VALUES (${code}, ${peer}, ${players}, 8, ${phase}, ${mode}, now())
        ON CONFLICT (code) DO UPDATE SET peer = EXCLUDED.peer, players = EXCLUDED.players,
        phase = EXCLUDED.phase, mode = EXCLUDED.mode, updated_at = now()`;
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      await sql`DELETE FROM rooms WHERE code = ${code}`;
      return res.status(200).json({ ok: true });
    }
    res.status(405).end();
  } catch (e) {
    res.status(500).json({ error: 'db' });
  }
}

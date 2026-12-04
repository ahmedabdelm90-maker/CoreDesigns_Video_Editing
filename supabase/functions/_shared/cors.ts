export const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'content-type': 'application/json' };
export const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: cors });

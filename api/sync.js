// A compare-and-swap mailbox for *encrypted* project packets. The client holds
// the secret, never the server. No public listing or raw screenplay endpoint.
const address=/^[A-Za-z0-9_-]{43}$/;
const limit=3_900_000;
export async function serve(req,res,preview) {
  function send(status,data={}) {
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(data));
  }
  // Capacitor serves the embedded site from this origin on Android. Pairing
  // explicitly selects the same HTTPS deployment as the browser client.
  if (req.headers.origin==='https://localhost') {
    res.setHeader('Access-Control-Allow-Origin',req.headers.origin);
    res.setHeader('Vary','Origin');
    res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    if(req.method==='OPTIONS') return send(200);
  }
  if(req.method!=='POST') return send(405);
  if(!req.headers['content-type']?.startsWith('application/json')) return send(415);
  if(+req.headers['content-length']>limit) return send(413);
  try {
    let body=req.body;
    if (body===undefined) {
      let raw='';
      for await (const chunk of req) {
        raw+=chunk;
        if (raw.length>limit) return send(413);
      }
      body=JSON.parse(raw);
    }
    const {key,version,data}=body;
    if(typeof key!=='string'||!address.test(key)||!Number.isSafeInteger(version)||version<0) return send(400);
    const write=data!==undefined;
    if (write && (typeof data!=='string'||data.length>limit||!/^[-_\w]+$/.test(data))) return send(400);
    let row;
    if(preview) {
      row=preview.get(key);
      if (write) {
        if ((row?.version??0)!==version) return send(409);
        if (preview.size>=64 && !row) return send(503);
        row={version:version+1,data};
        preview.set(key,row);
      }
    } else {
      const url=process.env.SUPABASE_URL, token=process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!url || !token) return send(503);
      const insert=write&&version===0;
      const query=insert?'':`?address=eq.${key}`+(write?`&version=eq.${version}`:'&select=version,payload');
      const db=await fetch(`${url}/rest/v1/loom_packets${query}`, {
        method:write?insert?'POST':'PATCH':'GET',
        headers:{ apikey:token,Authorization:`Bearer ${token}`,Prefer:'return=representation','Content-Type':'application/json' },
        body:write?JSON.stringify({address:key,version:version+1,payload:data}):undefined
      });
      if (db.status===409) return send(409);
      if (!db.ok) return send(503);
      const [item]=await db.json();
      if (item) row={data:item.payload,version:item.version};
      else if (write) return send(409);
    }
    const result={version:row?.version??0, temporary:!!preview};
    if (!write && row && row.version!==version) result.data=row.data;
    send(200,result);
  } catch (error) { send(error instanceof SyntaxError?400:503); }
}
export default (request,response)=>serve(request,response);

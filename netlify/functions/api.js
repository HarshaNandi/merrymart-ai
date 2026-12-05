import serverless from 'serverless-http';
import app from '../../server/index.js';

// Netlify routes /api/* here. Keep the original Express /api prefix.
const invoke=serverless(app);
export const handler=async(event,context)=>{
 const pathname=event.path||'';
 const match=pathname.match(/(?:^|\/)\.netlify\/functions\/api(\/.*)?$/);
 const adjusted=match?{...event,path:'/api'+(match[1]||'')}:event;
 return invoke(adjusted,context);
};

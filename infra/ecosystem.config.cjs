const path=require('node:path');
const root=path.resolve(__dirname,'..');
module.exports={apps:[
 {name:'bakchodchess-api',cwd:root,script:'apps/api/dist/index.js',instances:1,exec_mode:'fork',max_memory_restart:'512M',env:{NODE_ENV:'production',PORT:'4100'}},
 {name:'bakchodchess-web',cwd:path.join(root,'apps/web'),script:'node_modules/next/dist/bin/next',args:'start -H 127.0.0.1 -p 3100',instances:1,exec_mode:'fork',env:{NODE_ENV:'production'}}
]};


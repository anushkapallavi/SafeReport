// Local demo only: temporary key, random staff password, nothing kept after you stop it.
const c=require('crypto');
process.env.DATA_KEY=c.randomBytes(32).toString('hex');
process.env.ADMIN_PASSWORD=c.randomBytes(9).toString('hex');
process.env.DB_PATH=':memory:';
console.log('Open http://localhost:3000\nStaff password: '+process.env.ADMIN_PASSWORD);
require('./server.js');

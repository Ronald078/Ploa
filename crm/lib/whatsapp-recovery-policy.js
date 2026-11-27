'use strict';
const requiresPairing=reason=>['LOGOUT','CONFLICT','UNPAIRED','UNPAIRED_IDLE','AUTH_FAILURE'].includes(String(reason||'').toUpperCase());
module.exports={requiresPairing};

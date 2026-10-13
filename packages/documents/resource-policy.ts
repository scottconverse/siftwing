import { freemem } from 'node:os';
const reserveGb=Number(process.env.SIFTWING_DOCUMENT_MIN_FREE_GB??6);
if(!Number.isFinite(reserveGb)||reserveGb<=0)throw Error('INVALID_DOCUMENT_MIN_FREE_GB');
export const documentResourcePolicy={maxRssBytes:4*1024**3,minAvailableBytes:reserveGb*1024**3};
export function preflightDocumentMemory(policy=documentResourcePolicy,availableBytes=freemem()){
 if(availableBytes<policy.minAvailableBytes)throw Object.assign(new Error(`Document OCR held: available physical memory ${(availableBytes/1024**3).toFixed(2)} GiB; needed reserve ${(policy.minAvailableBytes/1024**3).toFixed(2)} GiB`),{code:'MEMORY_PRESSURE'});
 return {...policy,availableBytes,checkedAt:new Date().toISOString()};
}

import { freemem } from 'node:os';
export const documentResourcePolicy={maxRssBytes:4*1024**3,minAvailableBytes:16*1024**3};
export function preflightDocumentMemory(policy=documentResourcePolicy,availableBytes=freemem()){
 if(availableBytes<policy.minAvailableBytes)throw Object.assign(new Error('Document OCR held: available physical memory is below the 16 GiB reserve'),{code:'MEMORY_PRESSURE'});
 return {...policy,availableBytes,checkedAt:new Date().toISOString()};
}

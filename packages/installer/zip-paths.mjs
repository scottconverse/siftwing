import {open} from 'node:fs/promises';
import {join} from 'node:path';

const fail=(code,message)=>Object.assign(new Error(message),{code});

// Read only the ZIP index: the pinned application and Python archives can exceed a gigabyte.
export async function checkZipInstallPaths(archive,root,version,role){
 const file=await open(archive,'r');
 try{
  const size=(await file.stat()).size,tail=Buffer.alloc(Math.min(size,65557));
  await file.read(tail,0,tail.length,size-tail.length);
  let eocd=-1;
  for(let i=tail.length-22;i>=0;i--){if(tail.readUInt32LE(i)===0x06054b50&&i+22+tail.readUInt16LE(i+20)===tail.length){eocd=i;break;}}
  if(eocd<0)throw fail('ZIP_INDEX_INVALID','ZIP central directory was not found');
  const count=tail.readUInt16LE(eocd+10),length=tail.readUInt32LE(eocd+12),offset=tail.readUInt32LE(eocd+16);
  if(count===0xffff||length===0xffffffff||offset===0xffffffff||length>32*1024*1024||offset+length>size)throw fail('ZIP_INDEX_UNSUPPORTED','ZIP central directory exceeds the bounded index');
  const directory=Buffer.alloc(length);await file.read(directory,0,length,offset);
  let cursor=0,longest='';
  for(let i=0;i<count;i++){
   if(cursor+46>length||directory.readUInt32LE(cursor)!==0x02014b50)throw fail('ZIP_INDEX_INVALID','ZIP central directory entry is invalid');
   const nameLength=directory.readUInt16LE(cursor+28),extraLength=directory.readUInt16LE(cursor+30),commentLength=directory.readUInt16LE(cursor+32),end=cursor+46+nameLength+extraLength+commentLength;
   if(end>length)throw fail('ZIP_INDEX_INVALID','ZIP central directory entry exceeds its boundary');
   const name=directory.toString('utf8',cursor+46,cursor+46+nameLength).replaceAll('/', '\\');
   const target=join(root,'releases',version,role,name);
   if(target.length>longest.length)longest=target;
   cursor=end;
  }
  if(cursor!==length)throw fail('ZIP_INDEX_INVALID','ZIP central directory has trailing entries');
  if(longest.length>=260)throw fail('INSTALL_PATH_TOO_LONG',`ZIP entry would require ${longest.length} characters; Windows limit is 260: ${longest}`);
  return {longestPath:longest,length:longest.length,limit:260};
 }finally{await file.close();}
}

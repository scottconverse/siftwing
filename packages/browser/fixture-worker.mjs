// Test-only IPC peer: no Playwright, browser, network or subprocess descendants.
process.on('message', message => {
 if(message.type==='launch')process.send({type:'request',id:1,url:message.input.url,method:'GET',resourceType:'document'});
 if(message.type==='response')process.send({type:'captured',capture:{url:message.finalUrl,title:'Fixture',html:'<main>Retained fixture content</main>',text:'Retained fixture content',completeness:{level:'full',reason:'fixture-content'},gaps:[]}});
 if(message.type==='close')process.exit(0);
});
process.on('disconnect',()=>process.exit(0));

const { app, BrowserWindow, protocol, net, Menu } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
protocol.registerSchemesAsPrivileged([{scheme:'templar',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.setName('TEMPLAR The Last Crusade');
app.whenReady().then(()=>{
  const root=path.join(__dirname,'game');
  protocol.handle('templar', async request=>{
    try {
      const url=new URL(request.url);
      if(url.hostname!=='game'||!['GET','HEAD'].includes(request.method)) return new Response(null,{status:403});
      const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if(!file.startsWith(root+path.sep)) return new Response(null,{status:403});
      const result=await net.fetch(pathToFileURL(file).href,{method:request.method,headers:request.headers});
      return result;
    } catch { return new Response(null,{status:404}); }
  });
  const win=new BrowserWindow({width:1280,height:800,minWidth:800,minHeight:500,backgroundColor:'#15121a',webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('templar://game/'))event.preventDefault();});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'TEMPLAR',submenu:[{role:'togglefullscreen'},{role:'quit'}]}]));
  if (process.argv.includes('--smoke-test')) {
    const timeout=setTimeout(()=>app.exit(1),45000);
    win.webContents.on('render-process-gone',()=>app.exit(1));
    win.loadURL('templar://game/index.html').then(async()=>{
      const ok=await win.webContents.executeJavaScript(`(async()=>{
        const canvas=document.querySelector('canvas');
        const files=await Promise.all(['game.js','assets/soundtrack/Menu.mp3','assets/intro/TEMPLAR_The_Last_Crusade_Intro.mov'].map(async p=>(await fetch(p,{method:'HEAD'})).ok));
        localStorage.setItem('desktop-smoke','ok');
        const saved=localStorage.getItem('desktop-smoke')==='ok';
        localStorage.removeItem('desktop-smoke');
        return !!(canvas && document.querySelector('#frontMenu') && window.TemplarAudio && files.every(Boolean) && saved);
      })()`);
      clearTimeout(timeout);
      app.exit(ok?0:1);
    }).catch(()=>app.exit(1));
  } else win.loadURL('templar://game/index.html');
});
app.on('window-all-closed',()=>app.quit());

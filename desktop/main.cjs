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
  win.loadURL('templar://game/index.html');
});
app.on('window-all-closed',()=>app.quit());

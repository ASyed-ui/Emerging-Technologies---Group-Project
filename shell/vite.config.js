import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {federation} from '@module-federation/vite';
const shared={
  react:{singleton:true,requiredVersion:'19.3.0'},
  'react-dom':{singleton:true,requiredVersion:'19.3.0'},
  '@apollo/client':{singleton:true,requiredVersion:'4.3.2'},
  '@apollo/client/react':{singleton:true,requiredVersion:'4.3.2'},
  graphql:{singleton:true,requiredVersion:'16.14.2'},
  rxjs:{singleton:true,requiredVersion:'7.8.2'}
};
export default defineConfig({
  plugins:[react(),tailwindcss(),federation({dts:false,name:'devpilotShell',remotes:{
    projects:{type:'module',name:'projects',entry:(process.env.PROJECTS_REMOTE_URL||'http://localhost:3001')+'/remoteEntry.js',entryGlobalName:'projects',shareScope:'default'},
    aiReview:{type:'module',name:'aiReview',entry:(process.env.AI_REMOTE_URL||'http://localhost:3002')+'/remoteEntry.js',entryGlobalName:'aiReview',shareScope:'default'}
  },shared})],
  build:{target:'esnext'},
  server:{host:'127.0.0.1',port:3000,strictPort:true,origin:'http://localhost:3000'},
  preview:{host:'127.0.0.1',port:3000,strictPort:true}
});

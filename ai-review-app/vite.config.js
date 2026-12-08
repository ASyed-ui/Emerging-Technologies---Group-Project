import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {federation} from '@module-federation/vite';
export default defineConfig({
  base:(process.env.REMOTE_BASE_URL||'http://localhost:3002')+'/',
  plugins:[react(),tailwindcss(),federation({dts:false,name:'aiReview',filename:'remoteEntry.js',
    exposes:{'./AIReviewPage':'./src/AIReviewPage.jsx'},
    shared:{react:{singleton:true,requiredVersion:'19.3.0'},'react-dom':{singleton:true,requiredVersion:'19.3.0'},
      '@apollo/client':{singleton:true,requiredVersion:'4.3.2'},
      '@apollo/client/react':{singleton:true,requiredVersion:'4.3.2'},
      graphql:{singleton:true,requiredVersion:'16.14.2'},rxjs:{singleton:true,requiredVersion:'7.8.2'}}
  })],build:{target:'esnext'},
  server:{host:'127.0.0.1',port:3002,strictPort:true,origin:'http://localhost:3002',cors:{origin:['http://localhost:3000']}},
  preview:{host:'127.0.0.1',port:3002,strictPort:true,cors:{origin:'http://localhost:3000'}}
});

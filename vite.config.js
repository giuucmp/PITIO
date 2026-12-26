import {defineConfig} from 'vite'
import {attachHub} from './net/hub.js'

export default defineConfig({
 plugins:[{
  name:'pitio-local-rooms',
  configureServer(dev){
   if(dev.httpServer)attachHub(dev.httpServer,{vite:true})
  }
 }]
})

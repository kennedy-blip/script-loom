import { project } from '../editor/project.svelte.js';
import { SyncQueue } from './syncQueue.js';

export const syncState=$state({queue:[],links:{}});
export const sync=new SyncQueue(project,(queue,links)=>{
  syncState.queue=queue;
  syncState.links=links;
});

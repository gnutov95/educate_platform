import {operations} from './operations.js';
import {registry} from './registry.js';
import {data} from './data.js';
import {mesh} from './mesh.js';
import {serverless} from './serverless.js';

export const roadmapWorkshops=[registry,data,mesh,serverless,...operations];

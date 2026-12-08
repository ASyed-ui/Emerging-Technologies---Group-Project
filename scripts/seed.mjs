// OPTIONAL development-only sample data. This script never runs automatically.
// Run with npm run seed after setting .env. Each run generates fresh demo credentials.
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
const rootEnv=fileURLToPath(new URL('../.env',import.meta.url));
dotenv.config({path:rootEnv});
const authUri=process.env.MONGODB_AUTH_URI||'mongodb://127.0.0.1:27017/devpilot_auth';
const projectsUri=process.env.MONGODB_PROJECTS_URI||'mongodb://127.0.0.1:27017/devpilot_projects';
const auth=mongoose.createConnection(authUri);const projects=mongoose.createConnection(projectsUri);
try {
  await Promise.all([auth.asPromise(),projects.asPromise()]);
  const users=auth.collection('users');const projectDocs=projects.collection('projects');
  const features=projects.collection('featurerequests');const drafts=projects.collection('drafts');
  const runId=randomBytes(4).toString('hex');
  const demo=[
    {username:`devpilot_alex_${runId}`,email:`alex.${runId}@devpilot.test`,password:randomBytes(24).toString('base64url')},
    {username:`devpilot_jamie_${runId}`,email:`jamie.${runId}@devpilot.test`,password:randomBytes(24).toString('base64url')}
  ];
  const ids=[];
  for(const {username,email,password} of demo){
    const hash=await bcrypt.hash(password,12);
    await users.updateOne({email},{$setOnInsert:{username,email,password:hash,role:'developer',createdAt:new Date()}},{upsert:true});
    ids.push((await users.findOne({email}))._id);
  }
  const title='DevPilot Sample Project';
  await projectDocs.updateOne({owner:ids[0],title},{$setOnInsert:{owner:ids[0],title,description:'Sample project for the COMP308 milestone demonstration.',techStack:['React','GraphQL','MongoDB'],createdAt:new Date()}},{upsert:true});
  const project=await projectDocs.findOne({owner:ids[0],title});
  await features.updateOne({projectId:project._id,title:'Add API validation'},{$setOnInsert:{projectId:project._id,title:'Add API validation',description:'Validate project mutation inputs and reject unauthorized requests.',status:'open',submittedBy:ids[0],createdAt:new Date()}},{upsert:true});
  await drafts.updateOne({projectId:project._id,title:'Validation draft v1'},{$setOnInsert:{projectId:project._id,title:'Validation draft v1',description:'function validateTitle(input) { return input.trim(); }',status:'submitted',submittedBy:ids[0],createdAt:new Date()}},{upsert:true});
  console.log('Demo users created (local development only):');
  for(const {username,email,password} of demo) console.log(` - ${email} / ${password} (${username})`);
  console.log('Credentials are generated for this run. Store them only for the local demo; do NOT deploy these accounts.');
}finally{await Promise.all([auth.close(),projects.close()]);}

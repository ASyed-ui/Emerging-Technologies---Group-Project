import { GraphQLError } from 'graphql';
import mongoose from 'mongoose';
import { Project } from './models.js';

export function error(message, code) {throw new GraphQLError(message,{extensions:{code}});}
export function currentUserId(context) {
  const id=context.req.session?.userId;
  if(!id||!mongoose.isValidObjectId(id))error('Sign in is required.','UNAUTHENTICATED');
  return id;
}
export async function ownedProject(projectId, context) {
  const userId=currentUserId(context);
  if(!mongoose.isValidObjectId(projectId))error('Invalid project id.','BAD_USER_INPUT');
  const project=await Project.findById(projectId);
  if(!project)error('Project not found.','NOT_FOUND');
  if(String(project.owner)!==String(userId))error('You do not have access to this project.','FORBIDDEN');
  return project;
}
export function clean(value,max=2000,label='Text') {
  const text=String(value||'').trim();
  if(!text||text.length>max)error(`${label} must be 1-${max} characters.`,'BAD_USER_INPUT');
  return text;
}

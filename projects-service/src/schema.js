import gql from 'graphql-tag';
import { Project, FeatureRequest, Draft } from './models.js';
import mongoose from 'mongoose';
import { currentUserId, ownedProject, clean, error } from './guards.js';

export const typeDefs = gql`
  extend schema @link(url:"https://specs.apollo.dev/federation/v2.3",import:["@key"])
  type User @key(fields:"id",resolvable:false) {id:ID!}
  type Project @key(fields:"id") {
    id:ID!
    owner:User!
    title:String!
    description:String!
    techStack:[String!]!
    createdAt:String!
  }
  type FeatureRequest {id:ID!,projectId:ID!,title:String!,description:String!,status:String!,submittedBy:User!,createdAt:String!}
  type Draft {id:ID!,projectId:ID!,title:String!,description:String!,status:String!,submittedBy:User!,createdAt:String!}
  input CreateProjectInput {title:String!,description:String!,techStack:[String!]}
  type Query {
    myProjects:[Project!]!
    project(id:ID!):Project
    featureRequests(projectId:ID!):[FeatureRequest!]!
    draftHistory(projectId:ID!):[Draft!]!
    draft(id:ID!):Draft
  }
  type Mutation {
    createProject(input:CreateProjectInput!):Project!
    addFeatureRequest(projectId:ID!,title:String!,description:String!):FeatureRequest!
    updateFeatureRequest(id:ID!,title:String!,description:String!,status:String!):FeatureRequest!
    deleteFeatureRequest(id:ID!):Boolean!
    submitDraft(projectId:ID!,title:String!,description:String!):Draft!
  }
`;
function projectView(p){return {id:String(p._id),owner:{__typename:'User',id:String(p.owner)},title:p.title,description:p.description,techStack:p.techStack||[],createdAt:p.createdAt.toISOString()};}
function itemView(o){return {id:String(o._id),projectId:String(o.projectId),title:o.title,description:o.description,status:o.status,submittedBy:{__typename:'User',id:String(o.submittedBy)},createdAt:o.createdAt.toISOString()};}
export const resolvers={
  Project:{__resolveReference:async (ref,_,ctx)=>{
    const p=await ownedProject(ref.id,ctx);return projectView(p);
  }},
  Query:{
    myProjects:async (_p,_a,ctx)=>{
      const userId=currentUserId(ctx);
      return (await Project.find({owner:userId}).sort({createdAt:-1}).lean()).map(projectView);
    },
    project:async (_p,{id},ctx)=>projectView(await ownedProject(id,ctx)),
    featureRequests:async (_p,{projectId},ctx)=>{
      await ownedProject(projectId,ctx);
      return (await FeatureRequest.find({projectId}).sort({createdAt:-1}).lean()).map(itemView);
    },
    draftHistory:async (_p,{projectId},ctx)=>{
      await ownedProject(projectId,ctx);
      return (await Draft.find({projectId}).sort({createdAt:-1}).lean()).map(itemView);
    },
    draft:async (_p,{id},ctx)=>{
      currentUserId(ctx);
      if(!mongoose.isValidObjectId(id))error('Invalid draft id.','BAD_USER_INPUT');
      const draft=await Draft.findById(id);
      if(!draft)error('Draft not found.','NOT_FOUND');
      await ownedProject(draft.projectId,ctx);
      return itemView(draft);
    }
  },
  Mutation:{
    createProject:async (_p,{input},ctx)=>{
      const owner=currentUserId(ctx);
      const techStack=[...new Set((input.techStack||[]).map(s=>String(s).trim()).filter(Boolean))];
      if(techStack.length>20||techStack.some(s=>s.length>40))error('Invalid technology list.','BAD_USER_INPUT');
      return projectView(await Project.create({owner,title:clean(input.title,120,'Title'),description:clean(input.description,2000,'Description'),techStack}));
    },
    addFeatureRequest:async (_p,{projectId,title,description},ctx)=>{
      const owner=currentUserId(ctx);await ownedProject(projectId,ctx);
      return itemView(await FeatureRequest.create({projectId,title:clean(title,120,'Title'),description:clean(description,20000,'Description'),submittedBy:owner,status:'open'}));
    },
    updateFeatureRequest:async (_p,{id,title,description,status},ctx)=>{
      currentUserId(ctx);
      if(!mongoose.isValidObjectId(id))error('Invalid feature id.','BAD_USER_INPUT');
      const feature=await FeatureRequest.findById(id);
      if(!feature)error('Feature not found.','NOT_FOUND');
      await ownedProject(feature.projectId,ctx);
      if(!['open','in_progress','submitted'].includes(status))error('Invalid feature status.','BAD_USER_INPUT');
      feature.title=clean(title,120,'Title');feature.description=clean(description,20000,'Description');feature.status=status;
      await feature.save();
      return itemView(feature);
    },
    deleteFeatureRequest:async (_p,{id},ctx)=>{
      currentUserId(ctx);
      if(!mongoose.isValidObjectId(id))error('Invalid feature id.','BAD_USER_INPUT');
      const feature=await FeatureRequest.findById(id);
      if(!feature)error('Feature not found.','NOT_FOUND');
      await ownedProject(feature.projectId,ctx);
      await feature.deleteOne();
      return true;
    },
    submitDraft:async (_p,{projectId,title,description},ctx)=>{
      const owner=currentUserId(ctx);await ownedProject(projectId,ctx);
      return itemView(await Draft.create({projectId,title:clean(title,120,'Title'),description:clean(description,20000,'Draft'),submittedBy:owner,status:'submitted'}));
    }
  }
};

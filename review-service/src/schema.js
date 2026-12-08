import gql from 'graphql-tag';
import {GraphQLError} from 'graphql';
import mongoose from 'mongoose';
import {Review} from './models.js';
import {getOwnedDraft,ensureProjectAccess} from './projects-client.js';

export const typeDefs=gql`
  type ReviewEvidence {
    id:ID!
    sourceId:String!
    title:String!
    heading:String!
    sourceUrl:String!
    text:String!
    score:Float!
  }
  type ReviewIssue {
    index:Int!
    title:String!
    severity:String!
    explanation:String!
    suggestion:String!
    citationIds:[String!]!
    decision:String!
    decisionNote:String!
  }
  type ReviewEntry {
    id:ID!
    projectId:ID!
    draftId:ID!
    draftTitle:String!
    summary:String!
    confidence:Float!
    issues:[ReviewIssue!]!
    evidence:[ReviewEvidence!]!
    retrievalMode:String!
    model:String!
    reflectionAttempts:Int!
    createdAt:String!
  }
  type ReviewResult {
    status:String!
    reason:String
    review:ReviewEntry
  }
  type Query {
    reviewHistory(projectId:ID!):[ReviewEntry!]!
  }
  type Mutation {
    reviewDraft(draftId:ID!):ReviewResult!
    decideReviewIssue(reviewId:ID!,issueIndex:Int!,decision:String!,note:String):ReviewEntry!
  }
`;
const fail=(message,code)=>{throw new GraphQLError(message,{extensions:{code}});};
function identity(ctx){
  const id=ctx.req.session?.userId;
  if(!id||!mongoose.isValidObjectId(id))fail('Sign in is required.','UNAUTHENTICATED');
  return String(id);
}
function validId(id){if(!mongoose.isValidObjectId(id))fail('Invalid identifier.','BAD_USER_INPUT');}
async function authenticatedProjectsCall(operation,ctx,id){
  try{return await operation(ctx.config.projectsUrl,ctx.req.headers.cookie||'',id);}
  catch(err){fail(err.message,err.code||'SERVICE_UNAVAILABLE');}
}
function reviewView(r){
  return {id:String(r._id),projectId:String(r.projectId),draftId:String(r.draftId),
    draftTitle:r.draftTitle,summary:r.summary,confidence:r.confidence,evidence:r.evidence,
    issues:r.issues.map((issue,index)=>({...(typeof issue.toObject==='function'?issue.toObject():issue),index})),
    retrievalMode:r.retrievalMode,model:r.model,reflectionAttempts:r.reflectionAttempts,
    createdAt:r.createdAt.toISOString()};
}
export function createResolvers(engine){
  return {
    Query:{
      reviewHistory:async (_p,{projectId},ctx)=>{
        identity(ctx);validId(projectId);
        await authenticatedProjectsCall(ensureProjectAccess,ctx,projectId);
        const rows=await Review.find({projectId}).sort({createdAt:-1}).limit(40);
        return rows.map(reviewView);
      }
    },
    Mutation:{
      reviewDraft:async (_p,{draftId},ctx)=>{
        const userId=identity(ctx);validId(draftId);
        const draft=await authenticatedProjectsCall(getOwnedDraft,ctx,draftId);
        const result=await engine(draft);
        if(result.status!=='complete')return {status:result.status,reason:result.reason||'Review not available',review:null};
        const saved=await Review.create({
          userId,projectId:draft.projectId,draftId:draft.id,draftTitle:draft.title,
          draftFingerprint:result.draftFingerprint,summary:result.summary,
          confidence:result.confidence,issues:result.issues,evidence:result.evidence,
          retrievalMode:result.retrievalMode,model:result.model,
          reflectionAttempts:result.reflectionAttempts
        });
        return {status:'complete',review:reviewView(saved)};
      },
      decideReviewIssue:async (_p,{reviewId,issueIndex,decision,note},ctx)=>{
        identity(ctx);validId(reviewId);
        if(!['accepted','rejected'].includes(decision))fail('Decision must be accepted or rejected.','BAD_USER_INPUT');
        if(typeof note!=='string'&&note!==undefined&&note!==null)fail('Invalid decision note.','BAD_USER_INPUT');
        if(String(note||'').length>500)fail('Decision note is too long.','BAD_USER_INPUT');
        const row=await Review.findById(reviewId);
        if(!row)fail('Review not found.','NOT_FOUND');
        await authenticatedProjectsCall(ensureProjectAccess,ctx,String(row.projectId));
        if(!Number.isInteger(issueIndex)||issueIndex<0||issueIndex>=row.issues.length)
          fail('Issue index does not exist.','BAD_USER_INPUT');
        row.issues[issueIndex].decision=decision;
        row.issues[issueIndex].decisionNote=String(note||'').trim();
        row.issues[issueIndex].decidedAt=new Date();
        await row.save();
        return reviewView(row);
      }
    }
  };
}

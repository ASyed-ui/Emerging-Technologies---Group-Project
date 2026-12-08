import mongoose from 'mongoose';

const issueSchema=new mongoose.Schema({
  title:{type:String,required:true},
  severity:{type:String,enum:['low','medium','high'],required:true},
  explanation:{type:String,required:true},
  suggestion:{type:String,required:true},
  citationIds:{type:[String],required:true},
  decision:{type:String,enum:['pending','accepted','rejected'],default:'pending'},
  decisionNote:{type:String,default:''},
  decidedAt:{type:Date,default:null}
},{_id:false});
const evidenceSchema=new mongoose.Schema({
  id:{type:String,required:true},
  sourceId:String,title:String,heading:String,sourceUrl:String,text:String,score:Number
},{_id:false});
const reviewSchema=new mongoose.Schema({
  userId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
  projectId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
  draftId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
  draftTitle:{type:String,required:true},
  draftFingerprint:{type:String,required:true},
  summary:{type:String,required:true},
  confidence:{type:Number,required:true},
  issues:{type:[issueSchema],default:[]},
  evidence:{type:[evidenceSchema],default:[]},
  retrievalMode:String,model:String,
  reflectionAttempts:{type:Number,default:1},
  createdAt:{type:Date,default:Date.now}
},{versionKey:false});
reviewSchema.index({projectId:1,createdAt:-1});
export const Review=mongoose.model('Review',reviewSchema);

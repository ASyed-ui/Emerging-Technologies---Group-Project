import mongoose from 'mongoose';
const opts = {versionKey:false};
const projectSchema = new mongoose.Schema({
  owner: {type: mongoose.Schema.Types.ObjectId, ref:'User', required:true},
  title: {type:String,required:true,trim:true,maxlength:120},
  description: {type:String,required:true,trim:true,maxlength:2000},
  techStack:{type:[String],default:[]},
  createdAt:{type:Date,default:Date.now}
},opts);
projectSchema.index({owner:1,createdAt:-1});
const itemFields = {
  projectId:{type:mongoose.Schema.Types.ObjectId,required:true,ref:'Project',index:true},
  title:{type:String,required:true,trim:true,maxlength:120},
  description:{type:String,required:true,trim:true,maxlength:20000},
  status:{type:String,enum:['open','in_progress','submitted'],default:'open'},
  submittedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  createdAt:{type:Date,default:Date.now}
};
const featureSchema = new mongoose.Schema(itemFields,opts);
const draftSchema = new mongoose.Schema(itemFields,opts);
draftSchema.index({projectId:1,createdAt:-1});
export const Project = mongoose.model('Project',projectSchema);
export const FeatureRequest=mongoose.model('FeatureRequest',featureSchema);
export const Draft=mongoose.model('Draft',draftSchema);

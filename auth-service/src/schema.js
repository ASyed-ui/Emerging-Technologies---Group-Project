import gql from 'graphql-tag';
import bcrypt from 'bcryptjs';
import { GraphQLError } from 'graphql';
import { User } from './models.js';

export const typeDefs = gql`
  extend schema @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])
  type User @key(fields: "id") {
    id: ID!
    username: String!
    email: String!
    role: String!
    createdAt: String!
  }
  type Query { currentUser: User }
  type Mutation {
    register(username: String!, email: String!, password: String!): User!
    login(email: String!, password: String!): User!
    logout: Boolean!
  }
`;

const fail = (message, code) => { throw new GraphQLError(message, { extensions: { code } }); };
function publicUser(user) {
  if (!user) return null;
  return { id: String(user._id), username: user.username, email: user.email, role: user.role, createdAt: user.createdAt.toISOString() };
}
const safeEmail = (value) => String(value).trim().toLowerCase();
async function signIn(req, id) {
  // Regeneration protects against session fixation on registration/login.
  await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
  req.session.userId = String(id);
  await new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
}

export const resolvers = {
  User: { __resolveReference: async ({id}) => publicUser(await User.findById(id)) },
  Query: {
    currentUser: async (_parent, _args, {req}) => {
      if (!req.session?.userId) return null;
      return publicUser(await User.findById(req.session.userId));
    }
  },
  Mutation: {
    register: async (_parent, {username, email, password}, {req}) => {
      const cleanUsername = username.trim();
      const cleanEmail = safeEmail(email);
      if (cleanUsername.length < 3 || cleanUsername.length > 40 || !/^\S+@\S+\.\S+$/.test(cleanEmail)) fail('Please provide a valid username and email.', 'BAD_USER_INPUT');
      if (password.length < 10 || password.length > 128) fail('Password must be between 10 and 128 characters.', 'BAD_USER_INPUT');
      if (await User.exists({ $or: [{username:cleanUsername}, {email:cleanEmail}] })) fail('Username or email is already registered.', 'BAD_USER_INPUT');
      try {
        const user = await User.create({ username: cleanUsername, email: cleanEmail, password: await bcrypt.hash(password, 12), role: 'developer' });
        await signIn(req, user.id);
        return publicUser(user);
      } catch (err) {
        if (err.code === 11000) fail('Username or email is already registered.', 'BAD_USER_INPUT');
        throw err;
      }
    },
    login: async (_parent, {email, password}, {req}) => {
      const user = await User.findOne({email:safeEmail(email)}).select('+password');
      if (!user || !(await bcrypt.compare(password, user.password))) fail('Incorrect email or password.', 'UNAUTHENTICATED');
      await signIn(req, user.id);
      return publicUser(user);
    },
    logout: async (_parent, _args, {req,res,cookieName,secure}) => {
      await new Promise((resolve, reject) => req.session.destroy(err => err ? reject(err) : resolve()));
      res.clearCookie(cookieName, { path: '/', httpOnly: true, sameSite:'lax', secure });
      return true;
    }
  }
};

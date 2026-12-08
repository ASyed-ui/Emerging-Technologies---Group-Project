import {ApolloClient,InMemoryCache,HttpLink} from '@apollo/client';
// THE ONLY ApolloClient created in DevPilot. Both federated remotes receive this instance via props.
export const client=new ApolloClient({
  link:new HttpLink({uri:import.meta.env.VITE_GRAPHQL_URL||'http://localhost:4000/graphql',credentials:'include'}),
  cache:new InMemoryCache({typePolicies:{User:{keyFields:['id']},Project:{keyFields:['id']}}})
});

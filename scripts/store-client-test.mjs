import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as catalog from '../src/services/tokenCatalog.ts';

const source = readFileSync(new URL('../src/services/tokenStore.ts',import.meta.url),'utf8');
const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
let customer='buyer1', account, linked=false, enabled=true, calls=0, result='success', subscriptions=[];
const sdk={
  PRODUCT_CATEGORY:{SUBSCRIPTION:'SUBSCRIPTION',NON_SUBSCRIPTION:'NON_SUBSCRIPTION'},
  PURCHASES_ERROR_CODE:{PURCHASE_CANCELLED_ERROR:'1',PAYMENT_PENDING_ERROR:'20'},
  isConfigured:async()=>!!account, configure:({appUserID})=>{account=appUserID;},
  getAppUserID:async()=>account,logIn:async id=>{account=id;},
  getCustomerInfo:async()=>({activeSubscriptions:subscriptions,managementURL:null}),
  restorePurchases:async()=>({activeSubscriptions:['cq_monthly_300:monthly'],managementURL:null}),
  getProducts:async(ids,category)=>ids.map(id=>({identifier:id+(category==='SUBSCRIPTION'?':monthly':''),
    price:19.99,priceString:'199 MAD',productCategory:category,subscriptionPeriod:category==='SUBSCRIPTION'?'P1M':null})),
  purchaseStoreProduct:async()=>{calls++;if(result!=='success') throw {code:result};},
};
const deps={
  'expo-constants':{default:{appOwnership:'standalone'}},
  'react-native':{Platform:{OS:'android'},NativeModules:{RNPurchases:{}}},
  './sessionProfile':{loadProfileId:async()=>customer,isLinkedProfile:()=>linked},
  './purchaseSdk':{loadPurchases:()=>sdk},'./tokenCatalog':catalog,
  '@/src/lib/supabase':{supabase:{
    rpc:async name=>{assert.equal(name,'cq_store_state');return {data:{customer,latest:null}}},
    functions:{invoke:async()=>({data:{ready:enabled,environment:'SANDBOX'}})},
  }},
};
const api={};
new Function('require','exports','process',js)(key=>{assert.ok(deps[key]);return deps[key];},api,{env:{
  EXPO_PUBLIC_RC_ANDROID_KEY:'goog_test', EXPO_PUBLIC_RC_ENVIRONMENT:'SANDBOX',
  EXPO_PUBLIC_TERMS_URL:'https://example.org/terms',EXPO_PUBLIC_PRIVACY_URL:'https://example.org/privacy',
}});
const shop=await api.openShop();
assert.equal(shop.products.length,4);
assert.equal(shop.products[0].priceString,'199 MAD');
const buy=()=>api.checkout(shop,catalog.catalog[0],()=>true);
assert.equal(await buy(),'pending');
result='1';
assert.equal(await buy(),'cancelled');
result='20';
assert.equal(await buy(),'pending');
result='other';
await assert.rejects(buy());
subscriptions=['cq_monthly_300:monthly'];
assert.equal(await api.checkout(shop,catalog.catalog[3],()=>true),'active');
assert.equal((await api.openShop(true)).active,'cq_monthly_300');
enabled=false;
await assert.rejects(buy());
enabled=true;
linked=true;
await assert.rejects(buy());
linked=false;
customer='buyer2';
await assert.rejects(buy());
assert.equal((await api.openShop()).customer,'buyer2');
assert.equal(account,'buyer2');
assert.equal(calls,4);
console.log('PASS native SDK fixture, localized prices, cancellation, pending, restore, duplicate plan and account isolation');

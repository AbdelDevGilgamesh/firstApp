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
function loadClient(env, dev = false) {
  const api = {};
  new Function('require','exports','process','__DEV__',js)(
    key=>{assert.ok(deps[key]);return deps[key];},api,{env},dev);
  return api;
}
const api=loadClient({
  EXPO_PUBLIC_RC_ANDROID_KEY:'goog_test', EXPO_PUBLIC_RC_ENVIRONMENT:'SANDBOX',
  EXPO_PUBLIC_TERMS_URL:'https://example.org/terms',EXPO_PUBLIC_PRIVACY_URL:'https://example.org/privacy',
});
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

const testEnv = { EXPO_PUBLIC_RC_ENVIRONMENT:'TEST_STORE', EXPO_PUBLIC_RC_TEST_KEY:'test_fixture' };
assert.equal(loadClient({...testEnv, EXPO_PUBLIC_RC_ANDROID_KEY:'goog_example'}).hasStore, false);
assert.equal(loadClient({...testEnv, EXPO_PUBLIC_RC_TEST_KEY:'goog_example'}, true).hasStore, false);
assert.equal(loadClient({...testEnv, EXPO_PUBLIC_RC_ENVIRONMENT:'PRODUCTION'}, true).hasStore, false);
const test = loadClient(testEnv, true);
assert.equal(test.hasStore,true);
await assert.rejects(test.openShop(), /Restart after switching stores/);
account=undefined;
subscriptions=[];
enabled=false;
const packages=catalog.catalog.map(({id, monthly})=>({
  identifier:id, product:{identifier:id, price:20, priceString:'200 MAD',
    productCategory:monthly?'SUBSCRIPTION':'NON_SUBSCRIPTION', subscriptionPeriod:monthly?'P1M':null}
}));
const offerings={all:{tokens:{availablePackages:packages}}};
sdk.getOfferings=async()=>offerings;
sdk.configure=({apiKey,appUserID})=>{assert.equal(apiKey,'test_fixture');account=appUserID;};
const purchased=[];
sdk.purchasePackage=async pkg=>{
  if(result!=='success') throw {code:result};
  purchased.push(pkg);
  return {productIdentifier:pkg.product.identifier};
};
const testShop=await test.openShop();
assert.equal(account,'rc-test-buyer2');
assert.equal(testShop.products.length,4);
result='success';
for(const item of catalog.catalog) assert.equal(await test.checkout(testShop,item,()=>true),'testSuccess');
assert.deepEqual(purchased,packages);
result='1';
assert.equal(await test.checkout(testShop,catalog.catalog[0],()=>true),'cancelled');
result='20';
assert.equal(await test.checkout(testShop,catalog.catalog[0],()=>true),'testPending');
subscriptions=['cq_monthly_300'];
assert.equal(await test.checkout(testShop,catalog.catalog[3],()=>true),'active');
offerings.all.tokens.availablePackages=[{...packages[0],product:packages[1].product},
  {...packages[2],product:{...packages[2].product,subscriptionPeriod:'P1Y'}}];
await assert.rejects(test.openShop(), /Missing Test Store packages/);
customer='buyer3';
await assert.rejects(test.checkout(testShop,catalog.catalog[1],()=>true), /Account changed/);
enabled=true;
await assert.rejects(api.openShop(), /Restart after switching stores/);
assert.equal(calls,4);
console.log('PASS Test Store packages, cancellation, pending, duplicate plans, account and release isolation');

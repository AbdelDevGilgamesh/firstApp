import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as catalog from '../src/services/tokenCatalog.ts';

const source = readFileSync(new URL('../src/services/tokenStore.ts',import.meta.url),'utf8');
const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
let customer='buyer1', account, configuredKey, linked=false, enabled=true, calls=0, result='success', subscriptions=[];
const memory=new Map();
const storage={
  getItem:async key=>memory.get(key)??null,
  setItem:async (key,value)=>{memory.set(key,value);},
  removeItem:async key=>{memory.delete(key);},
};
const sdk={
  PRODUCT_CATEGORY:{SUBSCRIPTION:'SUBSCRIPTION',NON_SUBSCRIPTION:'NON_SUBSCRIPTION'},
  PURCHASES_ERROR_CODE:{PURCHASE_CANCELLED_ERROR:'1',PAYMENT_PENDING_ERROR:'20'},
  isConfigured:async()=>!!account, configure:({appUserID,apiKey})=>{account=appUserID;configuredKey=apiKey;},
  getAppUserID:async()=>account,logIn:async id=>{account=id;},
  getCustomerInfo:async()=>({activeSubscriptions:subscriptions,managementURL:null}),
  restorePurchases:async()=>({activeSubscriptions:['cq_monthly_300:monthly'],managementURL:null}),
  getProducts:async(ids,category)=>ids.map(id=>({identifier:id+(category==='SUBSCRIPTION'?':monthly':''),
    price:19.99,priceString:'199 MAD',productCategory:category,subscriptionPeriod:category==='SUBSCRIPTION'?'P1M':null})),
  purchaseStoreProduct:async()=>{calls++;if(result!=='success') throw {code:result};
    return {transaction:{transactionIdentifier:'order-1'}}; },
};
const deps={
  '@react-native-async-storage/async-storage':{default:storage},
  'expo':{isRunningInExpoGo:()=>false},
  'react-native':{Platform:{OS:'android'},NativeModules:{RNPurchases:{}}},
  './sessionProfile':{loadProfileId:async()=>customer,isLinkedProfile:()=>linked},
  './purchaseSdk':{loadPurchases:()=>sdk},'./tokenCatalog':catalog,
  '@/src/lib/supabase':{supabase:{
    rpc:async (name,params)=>{
      if(name==='cq_store_receipt_status'){
        assert.equal(params.p_customer,customer);
        assert.equal(params.p_product,'cq_pack_300');
        assert.equal(params.p_store,'PLAY_STORE');
        assert.equal(params.p_env,'PRODUCTION');
        return {data:params.p_receipt==='order-1'?{tx:'tx1',refunded:false}:null};
      }
      assert.equal(name,'cq_store_state');return {data:{customer,latest:null}};
    },
    functions:{invoke:async()=>({data:{ready:enabled,environment:'PRODUCTION'}})},
  }},
};
function loadClient(env, dev = false) {
  const api = {};
  new Function('require','exports','process','__DEV__',js)(
    key=>{assert.ok(deps[key]);return deps[key];},api,{env},dev);
  return api;
}
const prod={
  EXPO_PUBLIC_RC_ANDROID_KEY:'goog_test', EXPO_PUBLIC_RC_ENVIRONMENT:'PRODUCTION',
  EXPO_PUBLIC_TERMS_URL:'https://example.org/terms',EXPO_PUBLIC_PRIVACY_URL:'https://example.org/privacy',
};
const api=loadClient({...prod, EXPO_PUBLIC_RC_ANDROID_KEY:undefined});
assert.equal(api.hasStore,true);
const shop=await api.openShop();
assert.match(configuredKey,/^goog_[A-Za-z0-9]{27}$/);
assert.equal(shop.products.length,4);
assert.equal(shop.products[0].priceString,'199 MAD');
const buy=()=>api.checkout(shop,catalog.catalog[0],()=>true);
const order=await buy();
assert.equal(order.receipt,'order-1');
assert.deepEqual(await buy(),order);
assert.equal(calls,1);
assert.deepEqual((await api.openShop()).pending,order);
assert.equal(await api.receiptStatus({...order,receipt:'old'}),null);
assert.deepEqual(await api.receiptStatus(order),{tx:'tx1',refunded:false});
customer='buyer-other';
assert.equal((await api.openShop()).pending,undefined);
customer='buyer1';
await api.forgetOrder(order);
assert.equal((await api.openShop()).pending,undefined);
result='1';
assert.equal(await buy(),'cancelled');
result='20';
assert.equal((await buy()).receipt,null);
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

for (const env of ['TEST_STORE','SANDBOX']) {
  assert.equal(loadClient({...prod,EXPO_PUBLIC_RC_ENVIRONMENT:env},true).hasStore,false);
}
assert.equal(loadClient({...prod,EXPO_PUBLIC_RC_ANDROID_KEY:'test_disabled'},true).hasStore,false);
assert.equal(loadClient({...prod,EXPO_PUBLIC_RC_ANDROID_KEY:''}).hasStore,false);
assert.equal(loadClient({...prod,EXPO_PUBLIC_RC_ENVIRONMENT:undefined}).hasStore,true);
deps['react-native'].Platform.OS='ios';
assert.equal(loadClient({}).hasStore,false);
deps['react-native'].Platform.OS='android';
const missingPolicy=loadClient({...prod,EXPO_PUBLIC_PRIVACY_URL:'http://invalid.invalid/'});
await assert.rejects(missingPolicy.checkout(shop,catalog.catalog[0],()=>true));
deps.expo.isRunningInExpoGo=()=>true;
assert.equal(loadClient(prod,true).hasStore,false);
deps.expo.isRunningInExpoGo=()=>false;
deps['react-native'].NativeModules={};
assert.equal(loadClient(prod,true).hasStore,false);
assert.equal(calls,4);
console.log('PASS production-only checkout, blocked non-store builds and missing payment settings');

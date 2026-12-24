import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as catalog from '../src/services/tokenCatalog.ts';

const source = readFileSync(new URL('../src/services/tokenStore.ts',import.meta.url),'utf8');
const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
let customer='buyer1', account, linked=false, enabled=true, calls=0, result='success', subscriptions=[];
const memory=new Map();
const storage={
  getItem:async key=>memory.get(key)??null,
  setItem:async (key,value)=>{memory.set(key,value);},
  removeItem:async key=>{memory.delete(key);},
};
const previewSource=readFileSync(new URL('../src/services/testStoreBalance.ts',import.meta.url),'utf8');
const helpers={};
new Function('require','exports',ts.transpileModule(previewSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,
  target:ts.ScriptTarget.ES2022}}).outputText)(()=>catalog,helpers);
const sdk={
  PRODUCT_CATEGORY:{SUBSCRIPTION:'SUBSCRIPTION',NON_SUBSCRIPTION:'NON_SUBSCRIPTION'},
  PURCHASES_ERROR_CODE:{PURCHASE_CANCELLED_ERROR:'1',PAYMENT_PENDING_ERROR:'20'},
  isConfigured:async()=>!!account, configure:({appUserID})=>{account=appUserID;},
  getAppUserID:async()=>account,logIn:async id=>{account=id;},
  getCustomerInfo:async()=>({activeSubscriptions:subscriptions,managementURL:null}),
  restorePurchases:async()=>({activeSubscriptions:['cq_monthly_300:monthly'],managementURL:null}),
  getProducts:async(ids,category)=>ids.map(id=>({identifier:id+(category==='SUBSCRIPTION'?':monthly':''),
    price:19.99,priceString:'199 MAD',productCategory:category,subscriptionPeriod:category==='SUBSCRIPTION'?'P1M':null})),
  purchaseStoreProduct:async()=>{calls++;if(result!=='success') throw {code:result};
    return {transaction:{transactionIdentifier:'order-1'}}; },
};
const deps={
  './testStoreBalance': helpers,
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
        assert.equal(params.p_env,'SANDBOX');
        return {data:params.p_receipt==='order-1'?{tx:'tx1',refunded:false}:null};
      }
      assert.equal(name,'cq_store_state');return {data:{customer,latest:null}};
    },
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
const info={nonSubscriptionTransactions:[],subscriptionsByProductIdentifier:{},activeSubscriptions:[]};
sdk.getCustomerInfo=async()=>({...info,activeSubscriptions:subscriptions});
sdk.invalidateCustomerInfoCache=async()=>{};
const periods=info.subscriptionsByProductIdentifier;
sdk.purchasePackage=async pkg=>{
  if(result!=='success') throw {code:result};
  purchased.push(pkg);
  const productIdentifier=pkg.product.identifier;
  if(pkg.product.productCategory==='NON_SUBSCRIPTION'){
    info.nonSubscriptionTransactions.push({productIdentifier,transactionIdentifier:'test-'+purchased.length});
  } else {
    periods[productIdentifier]={productIdentifier,purchaseDate:'2026-12-24T12:00:00Z',store:'TEST_STORE'};
  }
  return {productIdentifier,customerInfo:info};
};
const testShop=await test.openShop();
assert.equal(account,'rc-test-buyer2');
assert.equal(testShop.products.length,4);
result='success';
let expected=0;
for(const item of catalog.catalog){
  expected+=item.amount;
  assert.equal((await test.checkout(testShop,item,()=>true)).testBalance,expected);
}
assert.deepEqual(purchased,packages);
assert.equal(expected,1800);
info.nonSubscriptionTransactions.push(info.nonSubscriptionTransactions[0]);
assert.equal((await test.openShop()).testBalance,1800);
assert.equal((await test.checkout(testShop,catalog.catalog[0],()=>true)).testBalance,2100);
periods.cq_monthly_300.purchaseDate='2026-12-24T12:05:00Z';
assert.equal((await test.refreshPreview(customer)).testBalance,2400);
assert.equal((await test.refreshPreview(customer)).testBalance,2400);
periods.cq_monthly_300.refundedAt='2026-12-24T12:06:00Z';
assert.equal((await test.refreshPreview(customer)).testBalance,2100);
assert.equal(helpers.testStoreBalance({nonSubscriptionTransactions:[]},null).balance,0);
assert.equal(await test.receiptStatus(order),null);
result='failed';
await assert.rejects(test.checkout(testShop,catalog.catalog[0],()=>true));
result='1';
assert.equal(await test.checkout(testShop,catalog.catalog[0],()=>true),'cancelled');
result='20';
assert.equal(await test.checkout(testShop,catalog.catalog[0],()=>true),'testPending');
assert.equal((await test.openShop()).testBalance,2100);
console.log('PASS sandbox receipt replay, repeat pack, renewal, refund, failure and cancellation');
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

// Run the installed React Native SDK's Expo Go adapter. Only the host UI and the
// lower-level RevenueCat transport are fixtures, so no external payment is made.
const require = createRequire(import.meta.url);
const rn = deps['react-native'];
rn.NativeModules = {};
assert.equal(loadClient(testEnv,true).hasStore,false, 'An old native build still needs RNPurchases');
deps.expo.isRunningInExpoGo = () => true;
globalThis.expo = {modules:{ExpoGo:{}}};
assert.equal(loadClient(testEnv,false).hasStore,false);
assert.equal(loadClient({...testEnv,EXPO_PUBLIC_RC_TEST_KEY:'goog_wrong'},true).hasStore,false);
assert.equal(loadClient({EXPO_PUBLIC_RC_ENVIRONMENT:'PRODUCTION',EXPO_PUBLIC_RC_ANDROID_KEY:'goog_live'},true).hasStore,false);
rn.Platform.OS = 'web';
assert.equal(loadClient(testEnv,true).hasStore,false);
rn.Platform.OS = 'android';
let chosenButton='Test valid purchase', shown=0, buyer;
const history={originalAppUserId:'rc-test-buyer3',entitlements:{},activeSubscriptions:[],
  nonSubscriptionTransactions:[],subscriptionsByProductIdentifier:{}};
const adapter={
  getAppUserId:()=>buyer, getCustomerInfo:async()=>history,
  getOfferings:async()=>({current:null,all:{tokens:{availablePackages:packages.map(pkg=>({
    ...pkg,presentedOfferingContext:{offeringIdentifier:'tokens'}
  }))}}}),
  _purchaseSimulatedStorePackage:async({packageIdentifier, presentedOfferingContext})=>{
    assert.equal(presentedOfferingContext.offeringIdentifier,'tokens');
    const transaction={transactionIdentifier:'expo-pack-1',productIdentifier:packageIdentifier};
    history.nonSubscriptionTransactions.push(transaction);
    return {transaction,productIdentifier:packageIdentifier,customerInfo:history};
  },
};
rn.Alert={alert(title,body,buttons){
  assert.equal(title,'Test Store Purchase');
  assert.match(body,/cq_pack_300/);
  shown++;
  buttons.find(b=>b.text===chosenButton).onPress();
}};
require.cache[require.resolve('react-native')]={loaded:true,exports:rn};
require.cache[require.resolve('@revenuecat/purchases-js-hybrid-mappings')]={loaded:true,exports:{
  PurchasesCommon:{
    isConfigured:()=>!!buyer, getInstance:()=>adapter, setLogHandler:()=>{},
    configure:({apiKey,appUserId})=>{assert.equal(apiKey,testEnv.EXPO_PUBLIC_RC_TEST_KEY);buyer=appUserId;},
  },
}};
deps['./purchaseSdk'].loadPurchases=()=>require('react-native-purchases').default;
const go=loadClient(testEnv,true);
assert.equal(go.hasStore,true);
const goShop=await go.openShop();
assert.equal(goShop.products.length,4);
assert.equal(goShop.testBalance,0);
const goBuy=()=>go.checkout(goShop,catalog.catalog[0],()=>true);
assert.equal((await goBuy()).testBalance,300);
chosenButton='Cancel';
assert.equal(await goBuy(),'cancelled');
chosenButton='Test failed purchase';
await assert.rejects(goBuy());
assert.equal((await go.refreshPreview(customer)).testBalance,300);
assert.equal(shown,3);
assert.equal(calls,4);
console.log('PASS Expo Go SDK dialog, simulated credit, cancel, failure and live billing exclusion');

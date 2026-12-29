extern crate std;
use super::*;
use soroban_sdk::{testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke, AuthorizedFunction}, IntoVal, vec, symbol_short};
struct T { e:Env, id:Address, cfg:Config, admin:Address }
impl T {
 fn new(n:u32)->Self {
  let e=Env::new_with_config(soroban_sdk::testutils::EnvTestConfig{capture_snapshot_at_drop:false}); e.ledger().with_mut(|l| {l.timestamp=1000; l.min_persistent_entry_ttl=600000; l.max_entry_ttl=700000;});
  let admin=Address::generate(&e); let asset=e.register_stellar_asset_contract_v2(admin.clone()); asset.issuer().set_flag(soroban_sdk::xdr::AccountFlags::RevocableFlag); let token=asset.address();
  let mut specs=Vec::new(&e); for _ in 0..n {specs.push_back(StageSpec {amount:100,delivery_duration:120});}
  let cfg=Config {provider:Address::generate(&e),client:Address::generate(&e),resolver:Address::generate(&e),token,terms_hash:BytesN::from_array(&e,&[1;32]),schema_version:1,offer_expires_at:2000,review_duration:60,grace_duration:30,fast:true,stages:specs};
  let id=Address::generate(&e);
  e.mock_auths(&[MockAuth {address:&cfg.provider,invoke:&MockAuthInvoke {contract:&id,fn_name:"__constructor",args:(cfg.clone(),).into_val(&e),sub_invokes:&[]}}]);
  e.register_at(&id,Escrow,(cfg.clone(),)); e.set_auths(&[]);
  let t=Self{e,id,cfg,admin};
  t.e.mock_auths(&[MockAuth {address:&t.admin,invoke:&MockAuthInvoke{contract:&t.cfg.token,fn_name:"mint",args:(t.cfg.client.clone(),100000i128).into_val(&t.e),sub_invokes:&[]}}]);
  token::StellarAssetClient::new(&t.e,&t.cfg.token).mint(&t.cfg.client,&100000); t.e.set_auths(&[]); t
 }
 fn c(&self)->EscrowClient<'_>{EscrowClient::new(&self.e,&self.id)}
 fn at(&self,n:u64){self.e.ledger().with_mut(|l|l.timestamp=n);}
 fn auth(&self,a:&Address,f:&str,args:soroban_sdk::Vec<soroban_sdk::Val>){self.e.mock_auths(&[MockAuth{address:a,invoke:&MockAuthInvoke{contract:&self.id,fn_name:f,args,sub_invokes:&[]}}]);}
 fn fund(&self){
  self.e.mock_auths(&[MockAuth{address:&self.cfg.client,invoke:&MockAuthInvoke{contract:&self.id,fn_name:"fund",args:(self.cfg.terms_hash.clone(),).into_val(&self.e),sub_invokes:&[MockAuthInvoke{contract:&self.cfg.token,fn_name:"transfer",args:(self.cfg.client.clone(),self.id.clone(),self.c().get_order().total).into_val(&self.e),sub_invokes:&[]}]}}]);
  self.c().fund(&self.cfg.terms_hash);
  let auths=self.e.auths(); assert_eq!(auths.len(),1); assert_eq!(auths[0].0,self.cfg.client);
  match &auths[0].1.function {AuthorizedFunction::Contract((addr,name,_))=>{assert_eq!(addr,&self.id);assert_eq!(name,&symbol_short!("fund"));}, _=>panic!()};
  assert_eq!(auths[0].1.sub_invocations.len(),1); self.check(); self.e.set_auths(&[]);
 }
 fn submit(&self){self.auth(&self.cfg.provider,"submit_delivery",(self.cfg.terms_hash.clone(),).into_val(&self.e));self.c().submit_delivery(&self.cfg.terms_hash);self.check();self.e.set_auths(&[]);}
 fn approve(&self){self.auth(&self.cfg.client,"approve",().into_val(&self.e));self.c().approve();self.check();self.e.set_auths(&[]);}
 fn dispute(&self,a:&Address){self.auth(a,"raise_dispute",(a.clone(),self.cfg.terms_hash.clone()).into_val(&self.e));self.c().raise_dispute(a,&self.cfg.terms_hash);self.check();self.e.set_auths(&[]);}
 fn withdraw(&self,a:&Address){self.auth(a,"withdraw",(a.clone(),).into_val(&self.e));self.c().withdraw(a);self.check();self.e.set_auths(&[]);}
 fn check(&self){let o=self.c().get_order();assert_eq!(o.deposited,o.locked+o.provider_pending+o.client_pending+o.provider_withdrawn+o.client_withdrawn);assert!(token::Client::new(&self.e,&self.cfg.token).balance(&self.id)>=o.locked+o.provider_pending+o.client_pending);for (i,s) in o.stages.iter().enumerate(){if s.state==Phase::Settled{assert_eq!(s.provider_amount+s.client_amount,o.config.stages.get(i as u32).unwrap().amount);}}}
}
#[test] fn normal_two_stages_and_independent_withdrawal(){let t=T::new(2);t.fund();assert_eq!(t.c().get_order().stages.get(1).unwrap().state,Phase::Pending);t.submit();t.at(1020);t.approve();assert_eq!(t.c().get_order().stages.get(1).unwrap().activated_at,1020);t.withdraw(&t.cfg.provider);t.submit();t.approve();assert_eq!(t.c().get_order().status,Status::Completed);t.withdraw(&t.cfg.provider);assert_eq!(t.c().get_order().provider_withdrawn,200);t.auth(&t.cfg.provider,"withdraw",(t.cfg.provider.clone(),).into_val(&t.e));assert!(t.c().try_withdraw(&t.cfg.provider).is_err());}
#[test] fn delivery_boundaries(){for offset in [149,150,151]{let t=T::new(1);t.fund();t.at(1000+offset);t.auth(&t.cfg.provider,"submit_delivery",(t.cfg.terms_hash.clone(),).into_val(&t.e));assert_eq!(t.c().try_submit_delivery(&t.cfg.terms_hash).is_ok(),offset<=150);t.check();}}
#[test] fn overdue_boundaries_and_history(){for offset in [149,150,151]{let t=T::new(3);t.fund();t.submit();t.approve();t.at(1000+offset);t.auth(&t.cfg.client,"terminate_overdue",().into_val(&t.e));assert_eq!(t.c().try_terminate_overdue().is_ok(),offset>150);if offset>150{let o=t.c().get_order();assert_eq!(o.provider_pending,100);assert_eq!(o.client_pending,200);t.withdraw(&t.cfg.client);t.withdraw(&t.cfg.provider);}t.check();}}
#[test] fn review_boundaries(){for offset in [59,60,61]{for op in ["approve","settle_after_review","raise_dispute"]{let t=T::new(1);t.fund();t.submit();t.at(1000+offset);match op{"approve"=>{t.auth(&t.cfg.client,op,().into_val(&t.e));assert_eq!(t.c().try_approve().is_ok(),offset<60);},"settle_after_review"=>{t.auth(&t.cfg.provider,op,().into_val(&t.e));assert_eq!(t.c().try_settle_after_review().is_ok(),offset>=60);},_=>{t.auth(&t.cfg.client,op,(t.cfg.client.clone(),t.cfg.terms_hash.clone()).into_val(&t.e));assert_eq!(t.c().try_raise_dispute(&t.cfg.client,&t.cfg.terms_hash).is_ok(),offset<60);}}t.check();}}}
#[test] fn dispute_three_stages_all_splits(){for split in [0,35,100]{let t=T::new(3);t.fund();t.submit();t.approve();t.withdraw(&t.cfg.provider);t.dispute(&t.cfg.client);t.auth(&t.cfg.client,"approve",().into_val(&t.e));assert!(t.c().try_approve().is_err());t.auth(&t.cfg.client,"terminate_overdue",().into_val(&t.e));assert!(t.c().try_terminate_overdue().is_err());t.auth(&t.cfg.provider,"submit_delivery",(t.cfg.terms_hash.clone(),).into_val(&t.e));assert!(t.c().try_submit_delivery(&t.cfg.terms_hash).is_err());t.auth(&t.cfg.resolver,"resolve_dispute",(split,t.cfg.terms_hash.clone()).into_val(&t.e));t.c().resolve_dispute(&split,&t.cfg.terms_hash);t.check();let o=t.c().get_order();assert_eq!(o.provider_withdrawn,100);assert_eq!(o.provider_pending,split);assert_eq!(o.client_pending,200-split);assert_eq!(o.status,Status::Terminated);if split>0{t.withdraw(&t.cfg.provider);}t.withdraw(&t.cfg.client);t.auth(&t.cfg.resolver,"resolve_dispute",(split,t.cfg.terms_hash.clone()).into_val(&t.e));assert!(t.c().try_resolve_dispute(&split,&t.cfg.terms_hash).is_err());}}
#[test] fn missing_and_wrong_authorization(){let t=T::new(1);assert!(t.c().try_fund(&t.cfg.terms_hash).is_err());t.auth(&t.cfg.provider,"fund",(t.cfg.terms_hash.clone(),).into_val(&t.e));assert!(t.c().try_fund(&t.cfg.terms_hash).is_err());t.e.set_auths(&[]);t.fund();assert!(t.c().try_submit_delivery(&t.cfg.terms_hash).is_err());t.auth(&t.cfg.client,"submit_delivery",(t.cfg.terms_hash.clone(),).into_val(&t.e));assert!(t.c().try_submit_delivery(&t.cfg.terms_hash).is_err());t.e.set_auths(&[]);t.submit();assert!(t.c().try_approve().is_err());assert!(t.c().try_settle_after_review().is_err());assert!(t.c().try_raise_dispute(&t.cfg.client,&t.cfg.terms_hash).is_err());assert!(t.c().try_terminate_overdue().is_err());t.dispute(&t.cfg.provider);assert!(t.c().try_resolve_dispute(&50,&t.cfg.terms_hash).is_err());t.auth(&t.cfg.client,"resolve_dispute",(50i128,t.cfg.terms_hash.clone()).into_val(&t.e));assert!(t.c().try_resolve_dispute(&50,&t.cfg.terms_hash).is_err());t.check();}
#[test] fn offer_hash_expiry_withdrawal_and_repeat(){for delta in [0,1]{let t=T::new(1);t.at(2000+delta);if delta==0{t.fund();t.auth(&t.cfg.client,"fund",(t.cfg.terms_hash.clone(),).into_val(&t.e));assert!(t.c().try_fund(&t.cfg.terms_hash).is_err());t.e.set_auths(&[]);t.submit();t.at(2001);t.approve();assert_eq!(t.c().get_order().status,Status::Completed);}else{t.e.mock_all_auths();assert!(t.c().try_fund(&t.cfg.terms_hash).is_err());}t.check();}let t=T::new(1);t.e.mock_all_auths();assert!(t.c().try_fund(&BytesN::from_array(&t.e,&[9;32])).is_err());t.e.set_auths(&[]);assert!(t.c().try_withdraw_offer().is_err());t.auth(&t.cfg.provider,"withdraw_offer",().into_val(&t.e));t.c().withdraw_offer();t.e.mock_all_auths();assert!(t.c().try_fund(&t.cfg.terms_hash).is_err());t.check();}
#[test] fn allocation_bounds_and_state_race(){let t=T::new(1);t.fund();t.dispute(&t.cfg.provider);for amount in [-1i128,101]{t.auth(&t.cfg.resolver,"resolve_dispute",(amount,t.cfg.terms_hash.clone()).into_val(&t.e));assert!(t.c().try_resolve_dispute(&amount,&t.cfg.terms_hash).is_err());t.check();}let t=T::new(1);t.fund();t.submit();t.approve();t.e.mock_all_auths();assert!(t.c().try_raise_dispute(&t.cfg.client,&t.cfg.terms_hash).is_err());assert!(t.c().try_approve().is_err());t.check();}
#[test] fn overdue_dispute_execution_order_and_no_automatic_resolution(){
 // Existing policy: a late, unsubmitted stage can still be disputed.
 let t=T::new(3);t.fund();t.submit();t.approve();t.at(1151);
 t.dispute(&t.cfg.provider);
 t.auth(&t.cfg.client,"terminate_overdue",().into_val(&t.e));
 assert!(t.c().try_terminate_overdue().is_err());
 t.at(1000000);
 let o=t.c().get_order();assert_eq!(o.status,Status::Disputed);
 assert_eq!(o.locked,200);assert_eq!(o.provider_pending,100);t.check();
 // Opposite execution order: successful termination prevents a later dispute.
 let t=T::new(3);t.fund();t.submit();t.approve();t.at(1151);
 t.auth(&t.cfg.client,"terminate_overdue",().into_val(&t.e));t.c().terminate_overdue();
 t.auth(&t.cfg.provider,"raise_dispute",(t.cfg.provider.clone(),t.cfg.terms_hash.clone()).into_val(&t.e));
 assert!(t.c().try_raise_dispute(&t.cfg.provider,&t.cfg.terms_hash).is_err());
 let o=t.c().get_order();assert_eq!(o.status,Status::Terminated);
 assert_eq!(o.provider_pending,100);assert_eq!(o.client_pending,200);t.check();
}
#[test] fn failed_withdrawal_rolls_back_and_retries(){
 let t=T::new(2);t.fund();t.dispute(&t.cfg.client);
 t.auth(&t.cfg.resolver,"resolve_dispute",(40i128,t.cfg.terms_hash.clone()).into_val(&t.e));t.c().resolve_dispute(&40,&t.cfg.terms_hash);t.check();
 t.e.mock_all_auths();token::StellarAssetClient::new(&t.e,&t.cfg.token).set_authorized(&t.cfg.provider,&false);t.e.set_auths(&[]);
 t.auth(&t.cfg.provider,"withdraw",(t.cfg.provider.clone(),).into_val(&t.e));assert!(t.c().try_withdraw(&t.cfg.provider).is_err());
 assert_eq!(t.c().get_order().provider_pending,40);assert_eq!(t.c().get_order().provider_withdrawn,0);
 t.withdraw(&t.cfg.client);assert_eq!(t.c().get_order().client_withdrawn,160);assert_eq!(t.c().get_order().provider_pending,40);
 t.e.mock_all_auths();token::StellarAssetClient::new(&t.e,&t.cfg.token).set_authorized(&t.cfg.provider,&true);t.e.set_auths(&[]);t.withdraw(&t.cfg.provider);
}
#[test] fn extra_transfer_and_ttl(){let t=T::new(1);t.fund();t.e.mock_all_auths();token::Client::new(&t.e,&t.cfg.token).transfer(&t.cfg.client,&t.id,&50);t.e.set_auths(&[]);t.submit();t.approve();t.withdraw(&t.cfg.provider);assert_eq!(token::Client::new(&t.e,&t.cfg.token).balance(&t.id),50);t.c().maintain();t.e.as_contract(&t.id,||{assert!(t.e.storage().instance().has(&Key::Order));});t.check();}
#[test] fn invalid_constructor_parameters(){for case in 0..13{let t=T::new(1);let mut c=t.cfg.clone();match case{0=>c.client=c.provider.clone(),1=>c.resolver=c.client.clone(),2=>c.stages=Vec::new(&t.e),3=>c.stages=vec![&t.e,StageSpec{amount:1,delivery_duration:120},StageSpec{amount:1,delivery_duration:120},StageSpec{amount:1,delivery_duration:120},StageSpec{amount:1,delivery_duration:120}],4=>c.schema_version=2,5=>c.offer_expires_at=999,6=>c.review_duration=59,7=>c.grace_duration=31,8=>c.stages.set(0,StageSpec{amount:0,delivery_duration:120}),9=>c.stages.set(0,StageSpec{amount:1,delivery_duration:121}),10=>{c.stages.push_back(StageSpec{amount:i128::MAX,delivery_duration:120});},11=>c.offer_expires_at=u64::MAX,_=>{t.at(u64::MAX-100);c.offer_expires_at=u64::MAX;}};t.e.mock_all_auths();let result=std::panic::catch_unwind(std::panic::AssertUnwindSafe(||t.e.register(Escrow,(c,))));assert!(result.is_err(),"case {}",case);}}
#[test] fn constructor_requires_provider_and_is_not_callable_again(){let t=T::new(1);let result=std::panic::catch_unwind(std::panic::AssertUnwindSafe(||t.e.register(Escrow,(t.cfg.clone(),))));assert!(result.is_err());let result=t.e.try_invoke_contract::<(),soroban_sdk::Error>(&t.id,&soroban_sdk::Symbol::new(&t.e,"__constructor"),(t.cfg.clone(),).into_val(&t.e));assert!(result.is_err());}
#[test] fn ttl_maintenance_preserves_full_ledger(){use soroban_sdk::testutils::storage::Instance;let t=T::new(3);t.fund();t.submit();t.approve();t.dispute(&t.cfg.client);let before=t.c().get_order();let ttl=t.e.as_contract(&t.id,||t.e.storage().instance().get_ttl());t.e.ledger().with_mut(|l|l.sequence_number+=ttl-50000);let low=t.e.as_contract(&t.id,||t.e.storage().instance().get_ttl());assert_eq!(low,50000);t.c().maintain();let bumped=t.e.as_contract(&t.id,||t.e.storage().instance().get_ttl());assert_eq!(bumped,500000);assert_eq!(t.c().get_order(),before);}
#[test] fn ordinary_mode_limits_and_overflow(){for case in 0..8{let t=T::new(1);let mut c=t.cfg.clone();c.fast=false;c.review_duration=86400;c.grace_duration=86400;c.stages.set(0,StageSpec{amount:1,delivery_duration:86400});match case{0=>{},1=>c.review_duration=604800,2=>c.stages.set(0,StageSpec{amount:1,delivery_duration:2592000}),3=>c.review_duration=86399,4=>c.review_duration=604801,5=>c.grace_duration=86399,6=>c.stages.set(0,StageSpec{amount:1,delivery_duration:2592001}),_=>c.stages.set(0,StageSpec{amount:-1,delivery_duration:86400})};t.e.mock_all_auths();let res=std::panic::catch_unwind(std::panic::AssertUnwindSafe(||t.e.register(Escrow,(c,))));assert_eq!(res.is_ok(),case<3);}}
#[test] fn failed_funding_has_no_partial_ledger(){let t=T::new(1);t.e.mock_all_auths();token::Client::new(&t.e,&t.cfg.token).transfer(&t.cfg.client,&t.cfg.provider,&100000);assert!(t.c().try_fund(&t.cfg.terms_hash).is_err());let o=t.c().get_order();assert_eq!(o.status,Status::Published);assert_eq!(o.deposited,0);assert_eq!(o.locked,0);t.check();}
#[test] fn repeated_delivery_future_isolation_and_all_wrong_roles(){let t=T::new(3);t.fund();t.submit();t.e.mock_all_auths();assert!(t.c().try_submit_delivery(&t.cfg.terms_hash).is_err());assert_eq!(t.c().get_order().stages.get(1).unwrap().state,Phase::Pending);let outsider=Address::generate(&t.e);assert!(t.c().try_withdraw(&outsider).is_err());assert!(t.c().try_withdraw(&t.cfg.resolver).is_err());assert!(t.c().try_raise_dispute(&t.cfg.resolver,&t.cfg.terms_hash).is_err());t.e.set_auths(&[]);for bad in [&t.cfg.provider,&t.cfg.resolver]{t.auth(bad,"approve",().into_val(&t.e));assert!(t.c().try_approve().is_err());}t.e.set_auths(&[]);t.approve();t.e.set_auths(&[]);assert!(t.c().try_withdraw(&t.cfg.provider).is_err());t.auth(&t.cfg.client,"withdraw",(t.cfg.provider.clone(),).into_val(&t.e));assert!(t.c().try_withdraw(&t.cfg.provider).is_err());t.check();}
#[test] fn persistent_snapshot_restores_initialized_disputed_ledger(){let t=T::new(3);t.fund();t.submit();t.approve();t.dispute(&t.cfg.client);let snapshot=t.e.to_snapshot();let mut restored=Env::from_snapshot(snapshot);restored.set_config(soroban_sdk::testutils::EnvTestConfig{capture_snapshot_at_drop:false});let text=std::format!("{}",t.id.to_string());let id=Address::from_string(&String::from_str(&restored,&text));restored.as_contract(&id,||{let o:Order=restored.storage().instance().get(&Key::Order).unwrap();assert_eq!(o.status,Status::Disputed);assert_eq!(o.current,1);assert_eq!(o.deposited,300);assert_eq!(o.locked,200);assert_eq!(o.provider_pending,100);assert_eq!(o.stages.len(),3);assert_eq!(o.config.terms_hash.to_array(),[1;32]);assert!(restored.storage().instance().has(&Key::Order));});}
#[test] fn all_decision_roles_are_bound_to_root_authorization(){
 let t=T::new(1);
 for actor in [&t.cfg.client,&t.cfg.resolver]{t.auth(actor,"withdraw_offer",().into_val(&t.e));assert!(t.c().try_withdraw_offer().is_err());}
 for actor in [&t.cfg.provider,&t.cfg.resolver]{t.auth(actor,"fund",(t.cfg.terms_hash.clone(),).into_val(&t.e));assert!(t.c().try_fund(&t.cfg.terms_hash).is_err());}
 t.fund();
 for actor in [&t.cfg.client,&t.cfg.resolver]{t.auth(actor,"submit_delivery",(t.cfg.terms_hash.clone(),).into_val(&t.e));assert!(t.c().try_submit_delivery(&t.cfg.terms_hash).is_err());}
 t.submit();
 for actor in [&t.cfg.provider,&t.cfg.resolver]{t.auth(actor,"approve",().into_val(&t.e));assert!(t.c().try_approve().is_err());}
 t.at(1060);
 for actor in [&t.cfg.client,&t.cfg.resolver]{t.auth(actor,"settle_after_review",().into_val(&t.e));assert!(t.c().try_settle_after_review().is_err());}
 let t=T::new(1);t.fund();t.at(1151);
 for actor in [&t.cfg.provider,&t.cfg.resolver]{t.auth(actor,"terminate_overdue",().into_val(&t.e));assert!(t.c().try_terminate_overdue().is_err());}
 let t=T::new(1);t.fund();
 t.auth(&t.cfg.provider,"raise_dispute",(t.cfg.client.clone(),t.cfg.terms_hash.clone()).into_val(&t.e));assert!(t.c().try_raise_dispute(&t.cfg.client,&t.cfg.terms_hash).is_err());
 t.dispute(&t.cfg.client);
 for actor in [&t.cfg.provider,&t.cfg.client]{t.auth(actor,"resolve_dispute",(50i128,t.cfg.terms_hash.clone()).into_val(&t.e));assert!(t.c().try_resolve_dispute(&50,&t.cfg.terms_hash).is_err());}
 t.auth(&t.cfg.resolver,"resolve_dispute",(50i128,t.cfg.terms_hash.clone()).into_val(&t.e));t.c().resolve_dispute(&50,&t.cfg.terms_hash);
 for (role,bad) in [(&t.cfg.provider,&t.cfg.client),(&t.cfg.provider,&t.cfg.resolver),(&t.cfg.client,&t.cfg.provider),(&t.cfg.client,&t.cfg.resolver)]{t.auth(bad,"withdraw",(role.clone(),).into_val(&t.e));assert!(t.c().try_withdraw(role).is_err());}
 t.withdraw(&t.cfg.provider);t.withdraw(&t.cfg.client);t.check();
}

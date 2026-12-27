#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, BytesN, Env, String, Vec};
const DAY: u64 = 86400;
const THRESHOLD: u32 = 100000;
const TTL: u32 = 500000;
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StageSpec { pub amount: i128, pub delivery_duration: u64 }
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub provider: Address, pub client: Address, pub resolver: Address, pub token: Address,
    pub terms_hash: BytesN<32>, pub schema_version: u32, pub offer_expires_at: u64,
    pub review_duration: u64, pub grace_duration: u64, pub fast: bool, pub stages: Vec<StageSpec>,
}
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Status { Published, Withdrawn, Active, Disputed, Completed, Terminated }
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Phase { Pending, Active, Submitted, Disputed, Settled }
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Reason { None, Approved, Timeout, Overdue, Resolved }
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Stage {
    pub state: Phase, pub activated_at: u64, pub submitted_at: u64,
    pub delivery_hash: Option<BytesN<32>>, pub dispute_hash: Option<BytesN<32>>,
    pub decision_hash: Option<BytesN<32>>, pub provider_amount: i128, pub client_amount: i128, pub reason: Reason,
}
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Order {
    pub config: Config, pub status: Status, pub current: u32, pub total: i128,
    pub deposited: i128, pub locked: i128, pub provider_pending: i128, pub client_pending: i128,
    pub provider_withdrawn: i128, pub client_withdrawn: i128, pub stages: Vec<Stage>,
}
#[contracttype]
#[derive(Clone)]
enum Key { Order }
#[contract]
pub struct Escrow;
fn add(a: i128, b: i128) -> i128 { a.checked_add(b).expect("amount overflow") }
fn time(a: u64, b: u64) -> u64 { a.checked_add(b).expect("time overflow") }
fn load(e: &Env) -> Order { e.storage().instance().get(&Key::Order).expect("not initialized") }
fn save(e: &Env, o: &Order) {
    assert_eq!(o.deposited, add(add(add(add(o.locked,o.provider_pending),o.client_pending),o.provider_withdrawn),o.client_withdrawn), "ledger invariant");
    assert!(o.locked >= 0 && o.provider_pending >= 0 && o.client_pending >= 0);
    e.storage().instance().set(&Key::Order,o);
    e.storage().instance().extend_ttl(THRESHOLD,TTL);
}
fn phase(o: &Order, p: Phase) { assert_eq!(o.stages.get(o.current).unwrap().state,p,"wrong stage"); }
fn event(e: &Env, name: &str, o: &Order) { e.events().publish((String::from_str(e,name),o.current),(o.status.clone(),o.provider_pending,o.client_pending)); }
fn allocate(o: &mut Order, i: u32, p: i128, r: Reason) {
    let amount=o.config.stages.get(i).unwrap().amount;
    assert!(p>=0 && p<=amount,"invalid allocation");
    let mut s=o.stages.get(i).unwrap(); assert_ne!(s.state,Phase::Settled,"already settled");
    s.state=Phase::Settled; s.provider_amount=p; s.client_amount=amount-p; s.reason=r;
    o.stages.set(i,s); o.locked-=amount;
    o.provider_pending=add(o.provider_pending,p); o.client_pending=add(o.client_pending,amount-p);
}
fn settle(e: &Env, o: &mut Order, r: Reason) {
    let i=o.current; let amount=o.config.stages.get(i).unwrap().amount; allocate(o,i,amount,r);
    if i+1==o.stages.len() { o.status=Status::Completed; } else {
        o.current+=1; let mut s=o.stages.get(o.current).unwrap(); s.state=Phase::Active; s.activated_at=e.ledger().timestamp();
        // Validate future deadlines at activation too.
        time(time(s.activated_at,o.config.stages.get(o.current).unwrap().delivery_duration),o.config.grace_duration);
        o.stages.set(o.current,s);
    }
}
#[contractimpl]
impl Escrow {
    // Atomic deploy-time initialization: no exposed post-deployment initialize entry point.
    pub fn __constructor(e: Env, config: Config) {
        assert!(!e.storage().instance().has(&Key::Order),"already initialized");
        config.provider.require_auth();
        assert!(config.provider!=config.client && config.provider!=config.resolver && config.client!=config.resolver,"roles must differ");
        assert_eq!(config.schema_version,1,"unsupported schema");
        assert!(config.stages.len()>=1 && config.stages.len()<=3,"stage count");
        let now=e.ledger().timestamp();
        assert!(config.offer_expires_at>now && config.offer_expires_at<=time(now,48*3600),"offer validity");
        #[cfg(not(test))]
        {
            let expected=option_env!("ACCORDPAY_TOKEN").expect("build with ACCORDPAY_TOKEN");
            assert_eq!(config.token,Address::from_string(&String::from_str(&e,expected)),"fixed DemoUSD only");
            let testnet=e.crypto().sha256(&soroban_sdk::Bytes::from_slice(&e,b"Test SDF Network ; September 2015"));
            assert_eq!(e.ledger().network_id(),BytesN::<32>::from(testnet),"Testnet only");
        }
        if config.fast { assert_eq!(config.review_duration,60); assert_eq!(config.grace_duration,30); }
        else { assert!(config.review_duration>=DAY && config.review_duration<=7*DAY); assert_eq!(config.grace_duration,DAY); }
        let mut total=0i128; let mut stages=Vec::new(&e);
        for spec in config.stages.iter() {
            assert!(spec.amount>0,"positive amount"); total=add(total,spec.amount);
            if config.fast { assert_eq!(spec.delivery_duration,120); } else { assert!(spec.delivery_duration>=DAY && spec.delivery_duration<=30*DAY); }
            time(time(time(config.offer_expires_at,spec.delivery_duration),config.grace_duration),config.review_duration);
            stages.push_back(Stage {state:Phase::Pending,activated_at:0,submitted_at:0,delivery_hash:None,dispute_hash:None,decision_hash:None,provider_amount:0,client_amount:0,reason:Reason::None});
        }
        let o=Order {config,status:Status::Published,current:0,total,deposited:0,locked:0,provider_pending:0,client_pending:0,provider_withdrawn:0,client_withdrawn:0,stages};
        save(&e,&o); event(&e,"OrderInitialized",&o);
    }
    pub fn withdraw_offer(e: Env) { let mut o=load(&e); o.config.provider.require_auth(); assert_eq!(o.status,Status::Published); o.status=Status::Withdrawn; save(&e,&o); event(&e,"OfferWithdrawn",&o); }
    pub fn fund(e: Env, expected_terms_hash: BytesN<32>) {
        let mut o=load(&e); o.config.client.require_auth(); assert_eq!(o.status,Status::Published);
        assert_eq!(expected_terms_hash,o.config.terms_hash,"terms mismatch"); assert!(e.ledger().timestamp()<=o.config.offer_expires_at,"offer expired");
        token::Client::new(&e,&o.config.token).transfer(&o.config.client,&e.current_contract_address(),&o.total);
        o.deposited=o.total; o.locked=o.total; o.status=Status::Active;
        let mut s=o.stages.get(0).unwrap(); s.state=Phase::Active; s.activated_at=e.ledger().timestamp(); o.stages.set(0,s);
        save(&e,&o); event(&e,"Funded",&o);
    }
    pub fn submit_delivery(e: Env, delivery_hash: BytesN<32>) {
        let mut o=load(&e); o.config.provider.require_auth(); assert_eq!(o.status,Status::Active); phase(&o,Phase::Active);
        let mut s=o.stages.get(o.current).unwrap();
        assert!(e.ledger().timestamp()<=time(time(s.activated_at,o.config.stages.get(o.current).unwrap().delivery_duration),o.config.grace_duration),"delivery overdue");
        s.state=Phase::Submitted; s.submitted_at=e.ledger().timestamp(); time(s.submitted_at,o.config.review_duration); s.delivery_hash=Some(delivery_hash);
        o.stages.set(o.current,s); save(&e,&o); event(&e,"DeliverySubmitted",&o);
    }
    pub fn approve(e: Env) {
        let mut o=load(&e); o.config.client.require_auth(); assert_eq!(o.status,Status::Active); phase(&o,Phase::Submitted);
        assert!(e.ledger().timestamp()<time(o.stages.get(o.current).unwrap().submitted_at,o.config.review_duration),"review ended");
        settle(&e,&mut o,Reason::Approved); save(&e,&o); event(&e,"MilestoneSettled",&o);
    }
    pub fn settle_after_review(e: Env) {
        let mut o=load(&e); o.config.provider.require_auth(); assert_eq!(o.status,Status::Active); phase(&o,Phase::Submitted);
        assert!(e.ledger().timestamp()>=time(o.stages.get(o.current).unwrap().submitted_at,o.config.review_duration),"review ongoing");
        settle(&e,&mut o,Reason::Timeout); save(&e,&o); event(&e,"MilestoneSettled",&o);
    }
    pub fn raise_dispute(e: Env, actor: Address, reason_hash: BytesN<32>) {
        let mut o=load(&e); assert!(actor==o.config.provider || actor==o.config.client,"party only"); actor.require_auth(); assert_eq!(o.status,Status::Active);
        let mut s=o.stages.get(o.current).unwrap();
        assert!(s.state==Phase::Active || (s.state==Phase::Submitted && e.ledger().timestamp()<time(s.submitted_at,o.config.review_duration)),"cannot dispute");
        s.state=Phase::Disputed; s.dispute_hash=Some(reason_hash); o.stages.set(o.current,s); o.status=Status::Disputed; save(&e,&o); event(&e,"DisputeRaised",&o);
    }
    pub fn terminate_overdue(e: Env) {
        let mut o=load(&e); o.config.client.require_auth(); assert_eq!(o.status,Status::Active); phase(&o,Phase::Active);
        assert!(e.ledger().timestamp()>time(time(o.stages.get(o.current).unwrap().activated_at,o.config.stages.get(o.current).unwrap().delivery_duration),o.config.grace_duration),"not overdue");
        for i in o.current..o.stages.len() { allocate(&mut o,i,0,Reason::Overdue); }
        o.status=Status::Terminated; save(&e,&o); event(&e,"OrderTerminated",&o);
    }
    pub fn resolve_dispute(e: Env, provider_amount: i128, decision_hash: BytesN<32>) {
        let mut o=load(&e); o.config.resolver.require_auth(); assert_eq!(o.status,Status::Disputed); phase(&o,Phase::Disputed);
        let i=o.current; allocate(&mut o,i,provider_amount,Reason::Resolved);
        let mut s=o.stages.get(i).unwrap(); s.decision_hash=Some(decision_hash); o.stages.set(i,s);
        for j in i+1..o.stages.len() { allocate(&mut o,j,0,Reason::Resolved); }
        o.status=Status::Terminated; save(&e,&o); event(&e,"OrderTerminated",&o);
    }
    pub fn withdraw(e: Env, role: Address) {
        let mut o=load(&e); assert!(role==o.config.provider || role==o.config.client,"party only"); role.require_auth();
        let p=role==o.config.provider; let amount=if p {o.provider_pending} else {o.client_pending}; assert!(amount>0,"nothing to withdraw");
        if p { o.provider_pending=0; o.provider_withdrawn=add(o.provider_withdrawn,amount); } else { o.client_pending=0; o.client_withdrawn=add(o.client_withdrawn,amount); }
        save(&e,&o);
        token::Client::new(&e,&o.config.token).transfer(&e.current_contract_address(),&role,&amount);
        event(&e,"WithdrawalCompleted",&o);
    }
    pub fn get_order(e: Env) -> Order { load(&e) }
    pub fn maintain(e: Env) { let o=load(&e); save(&e,&o); }
}
#[cfg(test)] mod test;

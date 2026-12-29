import {OrgUnit as MembershipUnit} from './models.js';
import {Activity,Visit,activityMiddleware,enter,pulse} from './activity.js';
import {scopedState} from './state-access.js';
import {ContractEvent} from './contract-history.js';
import {mountFiles} from './files.js';
import {mountReports} from './reports.js';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { getDummyHash } from './bootstrap.js';
import {
  addFollowUp,
  CASE_STATUS,
  FOLLOW_ACTIONS,
  FOLLOW_RESULTS,
  FOLLOW_SUBJECTS,
  getAdminSettings,
  getLegalCase,
  legalStats,
  listLegalCases,
  referManual,
  saveAdminSettings,
  closeSettledInstallmentCases,
  syncInstallmentCasePayments,
  syncLegalReferrals,
  updateLegalStatus,
} from './legal.js';
import policy from './workspace-policy.cjs';
import { User, LegalCase, Lead } from './models.js';
import {
  DASH_KINDS,
  canSaveState,
  hasPerm,
  normalizeDashKind,
  normalizePerms,
  normalizeRole,
  normalizeUnitIds,
  normalizeBlocked, PERM_DEFS,
  publicUser,
  ROLE_DEFAULTS,
  ROLES,
} from './perms.js';
import { loadState, saveState } from './persist.js';
import {
  applyUserUnitMembership,
  createUnit,
  deleteUnit,
  listUnits,
  syncUserUnits,
  updateUnit,
} from './units.js';
import { AppError } from './validate.js';
import {
  serializeCase, canAccessCase, legalUnitId, seeWorkNotice,
  addWorkFollowUp,
  assignWorkCase,
  CASE_KINDS,
  createWorkCase,
  deleteWorkCase,
  getWorkCase,
  listWorkCases,

  transferWorkCase,
  updateWorkStatus,
  workStats,
} from './workcases.js';

export const api = Router();
api.use(activityMiddleware);

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false, xForwardedForHeader: false },
  message: { message: 'تلاش‌های ورود بیش از حد است. ۱۵ دقیقه بعد دوباره امتحان کنید.' },
});

async function unitAccess(user){
  const uid=String(user._id);
  const units=await MembershipUnit.find({_id:{$in:user.unitIds||[]},active:true}).select('perms dashKind headId').lean();
  user.$locals=user.$locals||{};
  user.$locals.unitPerms=[...new Set(units.flatMap(u=>u.perms||[]))].filter(p=>p!=='admin');
  const kinds=units.map(u=>normalizeDashKind(u.dashKind)).filter(Boolean);
  user.$locals.dashKind=kinds.includes('legal')?'legal':kinds.includes('contracts')?'contracts':kinds.includes('sales')?'sales':kinds.includes('manage')?'manage':'';
  const headed=await MembershipUnit.find({headId:uid,active:{$ne:false}}).select('_id').lean();
  user.$locals.headOfUnitIds=[...new Set(headed.map(u=>String(u._id)))];
  user.$locals.isUnitHead=user.$locals.headOfUnitIds.length>0;
}
async function requireAuth(req, res, next) {
  try {
    if (!req.session?.userId) return res.status(401).json({ message: 'وارد نشده‌اید' });
    const user = await User.findById(req.session.userId);
    if (!user || !user.active) {
      req.session.destroy(() => {});
      return res.status(401).json({ message: 'وارد نشده‌اید' });
    }
    user.role = normalizeRole(user.role);
    user.perms = normalizePerms(user.role, user.perms);
    user.unitIds = normalizeUnitIds(user.unitIds);
    await unitAccess(user);
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requirePerm(key) {
  return (req, res, next) => {
    if (!hasPerm(req.user, key)) return res.status(403).json({ message: 'به این بخش دسترسی ندارید' });
    next();
  };
}

function canRefer(user) {
  if(!policy.permittedOperation(user,'inbox'))return false;
  return hasPerm(user, 'write') || hasPerm(user, 'admin') || hasPerm(user, 'legal') || hasPerm(user, 'inbox')
    || !!user.$locals?.isUnitHead || normalizeUnitIds(user.$locals?.headOfUnitIds).length > 0;
}

function canInbox(user) {
  if(!policy.permittedOperation(user,'inbox'))return false;
  return hasPerm(user, 'inbox') || hasPerm(user, 'legal') || hasPerm(user, 'admin')
    || normalizeUnitIds(user.unitIds).length > 0
    || !!user.$locals?.isUnitHead || normalizeUnitIds(user.$locals?.headOfUnitIds).length > 0;
}

api.get('/health', (req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ ok: up });
});

api.get('/meta/options', (req, res) => {
  res.json({
    roles: ROLES,
    perms: PERM_DEFS,
    roleDefaults: ROLE_DEFAULTS,
    dashKinds: DASH_KINDS,
    caseStatus: CASE_STATUS,
    caseKinds: CASE_KINDS,
    followActions: FOLLOW_ACTIONS,
    followSubjects: FOLLOW_SUBJECTS,
    followResults: FOLLOW_RESULTS,
  });
});

async function sessionUser(user, session = null){
  const profile=publicUser(user);
  // Older leads store their sales representative as a name or username.
  const aliases=[...new Set([user.name,user.username].filter(Boolean))];
  const matches=await User.find({active:{$ne:false},$or:[{name:{$in:aliases}},{username:{$in:aliases}}]}).select('name username').lean();
  profile.leadAliases=aliases.filter(alias=>matches.filter(u=>u.name===alias||u.username===alias).length===1);
  const impersonatorId = session?.impersonatorId ? String(session.impersonatorId) : '';
  if (impersonatorId) {
    const admin = await User.findById(impersonatorId).select('name username').lean();
    profile.impersonating = true;
    profile.impersonator = {
      id: impersonatorId,
      name: admin?.name || 'مدیر سیستم',
      username: admin?.username || '',
    };
  }
  return profile;
}

function isSystemAdmin(user) {
  return normalizeRole(user?.role) === 'admin';
}
api.post('/auth/login', loginLimit, wrap(async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = username ? await User.findOne({ username }) : null;
  const hash = user?.passwordHash || getDummyHash();
  const ok = hash ? await bcrypt.compare(password, hash) : false;
  if (!user || !user.active || !ok) {
    await Activity.create({user:username.slice(0,64),actor:username.slice(0,64),action:'ورود ناموفق',target:'ورود به سامانه'});
    throw new AppError('نام کاربری یا رمز عبور نادرست است', 401);
  }
  await new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
  req.session.userId = String(user._id);
  await new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
  await unitAccess(user);req.user=user;await enter(req,user);
  await User.updateOne({ _id: user._id }, { lastLoginAt: new Date() });
  res.json({ user: await sessionUser(user, req.session) });
}));

api.post('/auth/logout', requireAuth, wrap(async (req, res) => {
  await pulse(req,true);
  const cookie = req.session?.cookie;
  req.session.destroy(() => {
    res.clearCookie('arman.sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: cookie?.secure || false,
    });
    res.json({ ok: true });
  });
}));

api.post('/view-event',requireAuth,wrap(async(req,res)=>{
  const views={cd:['cont','قرارداد'],rd:['res','رزرونامه'],cv:['cust','مشتری'],ad:['acct','حساب مالی'],wd:['inbox','ارجاع'],ld:['legal','پرونده حقوقی'],mv:['meet','قرار ملاقات']};
  const choice=views[req.body?.view],id=String(req.body?.id||'');
  const allowed=Array.isArray(choice)&&(hasPerm(req.user,choice[0])||choice[0]==='meet'&&hasPerm(req.user,'write'));
  if(!allowed||!/^[a-z0-9]{4,32}$/i.test(id))throw new AppError('پرونده نامعتبر',403);
  await Activity.create({user:req.user.username,actor:req.user.name,action:'باز کردن '+choice[1],target:id});
  res.sendStatus(204);
}));
api.post('/presence',requireAuth,wrap(async(req,res)=>{await pulse(req);res.sendStatus(204)}));
api.get('/admin/activity',requireAuth,requirePerm('admin'),wrap(async(req,res)=>{
  const filter=req.query.user?{user:String(req.query.user).slice(0,80)}:{};
  const cursor=req.query.before;
  const before=mongoose.isValidObjectId(cursor)?{_id:{$lt:cursor}}:{};
  if(req.query.kind==='report'){
    const events=await Activity.find({...filter,kind:'report',...before}).sort({_id:-1}).limit(51).lean();
    return res.json({events:events.slice(0,50),more:events.length>50,now:new Date()});
  }
  const sessionPage=Math.max(0,Math.min(100000,Number.parseInt(req.query.sessionPage)||0));
  const events=await Activity.find({...filter,...before}).sort({_id:-1}).limit(51).lean();
  const sessions=await Visit.find(filter,{_id:0}).sort({last:-1}).skip(sessionPage*30).limit(31).lean();
  res.json({events:events.slice(0,50),more:events.length>50,sessions:sessions.slice(0,30),moreSessions:sessions.length>30,now:new Date()});
}));
api.get('/auth/me', requireAuth, wrap(async (req, res) => {
  res.json({ user: await sessionUser(req.user, req.session) });
}));

api.post('/auth/password', requireAuth, wrap(async (req, res) => {
  if (req.session?.impersonatorId) {
    throw new AppError('در حالت مشاهده پرتال کاربر نمی‌توان رمز را تغییر داد', 403);
  }
  const current = String(req.body?.current || '');
  const next = String(req.body?.next || '');
  if (next.length < 5 || next.length > 72) throw new AppError('رمز جدید باید بین ۵ تا ۷۲ کاراکتر باشد');
  const ok = await bcrypt.compare(current, req.user.passwordHash);
  if (!ok) throw new AppError('رمز فعلی نادرست است', 401);
  req.user.passwordHash = await bcrypt.hash(next, 12);
  await req.user.save();
  res.json({ ok: true });
}));

api.post('/auth/stop-impersonate', requireAuth, wrap(async (req, res) => {
  const adminId = String(req.session?.impersonatorId || '');
  if (!adminId) throw new AppError('در حال مشاهده پرتال کاربر نیستید', 400);
  const admin = await User.findById(adminId);
  if (!admin || !admin.active || !isSystemAdmin(admin)) {
    throw new AppError('حساب مدیر سیستم برای بازگشت معتبر نیست', 403);
  }
  const fromName = req.user?.name || req.user?.username || '';
  const fromId = String(req.user?._id || '');
  await pulse(req, true);
  await new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
  req.session.userId = String(admin._id);
  delete req.session.impersonatorId;
  await new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
  await unitAccess(admin);
  req.user = admin;
  await enter(req, admin);
  await Activity.create({
    user: admin.username,
    actor: admin.name,
    action: 'بازگشت از پرتال کاربر',
    target: fromId,
    details: `بازگشت از حساب «${fromName}»`.slice(0, 200),
  }).catch(() => {});
  res.json({ user: await sessionUser(admin, req.session) });
}));

mountFiles(api,requireAuth,wrap);
mountReports(api,requireAuth,wrap);
api.get('/contract-history/:id',requireAuth,requirePerm('cont'),wrap(async(req,res)=>{
  const before=Number(req.query.before)||Number.MAX_SAFE_INTEGER;
  res.json(await ContractEvent.find({contract:req.params.id,version:{$lt:before}}).sort({version:-1}).limit(30).lean());
}));
api.get('/state', requireAuth, wrap(async (req, res) => {
  const state = await loadState();
  const settings = await getAdminSettings();
  state.data.cfg = { ...state.data.cfg, legalDays: settings.legalDays, autoLegal: settings.autoLegal };
  res.json({...state,data:scopedState(req.user,state.data)});
}));

api.put('/state', requireAuth, wrap(async (req, res) => {
  if (!canSaveState(req.user)) throw new AppError('اجازه ثبت و ویرایش ندارید', 403);
  const version = Number(req.body?.version ?? 0);
  if (!Number.isInteger(version) || version < 0) throw new AppError('نسخه داده‌ها نامعتبر است');
  const saved = await saveState(req.user, version, req.body?.data, undefined, req.body?.patch, req.body?.requestId);
  syncLegalReferrals(req.user.name || req.user.username).catch(() => {});
  res.json(saved);
}));

api.get('/admin/export', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  const state = await loadState();
  res.setHeader('Content-Disposition', 'attachment; filename="arman-crm-backup.json"');
  res.json({ exportedAt: new Date().toISOString(), ...state });
}));

api.get('/admin/settings', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  res.json(await getAdminSettings());
}));

api.put('/admin/settings', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  const saved = await saveAdminSettings(req.body || {});
  const synced = await syncLegalReferrals(req.user.name || 'مدیر');
  res.json({ ...saved, synced });
}));

api.post('/admin/legal-sync', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  res.json(await syncLegalReferrals(req.user.name || 'مدیر'));
}));

api.get('/units', requireAuth, wrap(async (req, res) => {
  if (!hasPerm(req.user, 'admin') && !canRefer(req.user) && !canInbox(req.user)) {
    throw new AppError('به واحدها دسترسی ندارید', 403);
  }
  const activeOnly = !hasPerm(req.user, 'admin') || req.query.active === '1';
  res.json(await listUnits({ activeOnly: !!activeOnly && !hasPerm(req.user, 'admin') }));
}));

api.get('/units/all', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  res.json(await listUnits({ activeOnly: false }));
}));

api.post('/units', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  res.status(201).json(await createUnit(req.body || {}));
}));

api.put('/units/:id', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  res.json(await updateUnit(req.params.id, req.body || {}));
}));

api.delete('/units/:id', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  res.json(await deleteUnit(req.params.id));
}));

api.get('/users', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  const [users, units] = await Promise.all([
    User.find().sort({ createdAt: 1 }).select('-passwordHash').lean(),
    MembershipUnit.find({ active: true }).select('perms dashKind').lean(),
  ]);
  const byId = new Map(units.map((u) => [String(u._id), u]));
  res.json(users.map((user) => {
    const mine = (user.unitIds || []).map((id) => byId.get(String(id))).filter(Boolean);
    const kinds = mine.map((u) => normalizeDashKind(u.dashKind)).filter(Boolean);
    user.$locals = {
      unitPerms: [...new Set(mine.flatMap((u) => u.perms || []))].filter((p) => p !== 'admin'),
      dashKind: kinds.includes('legal') ? 'legal' : kinds.includes('contracts') ? 'contracts' : kinds.includes('sales')?'sales':kinds.includes('manage') ? 'manage' : '',
    };
    return {
      ...publicUser(user),
      personalPerms:normalizePerms(user.role,user.perms),
      lastLoginAt: user.lastLoginAt || null,
    };
  }));
}));

api.get('/users/directory', requireAuth, wrap(async (req, res) => {
  if (!canRefer(req.user) && !canInbox(req.user) && !hasPerm(req.user, 'admin')) {
    throw new AppError('دسترسی ندارید', 403);
  }
  const users = await User.find({ active: { $ne: false } }).sort({ name: 1 }).select('name username unitIds role').lean();
  res.json(users.map((u) => ({
    id: String(u._id),
    name: u.name,
    username: u.username,
    role: u.role,
    unitIds: normalizeUnitIds(u.unitIds),
  })));
}));

api.post('/users', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim();
  const password = String(req.body?.password || '');
  const role = normalizeRole(req.body?.role);
  const perms = normalizePerms(role, req.body?.perms);
  const unitIds = normalizeUnitIds(req.body?.unitIds);
  const active = req.body?.active !== false;
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw new AppError('نام کاربری فقط حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط، بین ۳ تا ۳۲ نویسه');
  if (name.length < 2 || name.length > 80) throw new AppError('نام کاربر را وارد کنید');
  if (password.length < 5 || password.length > 72) throw new AppError('رمز کاربر باید بین ۵ تا ۷۲ کاراکتر باشد');
  try {
    const user = await User.create({
      username,
      name,
      role,
      perms, blocked:normalizeBlocked(req.body.blocked),
      unitIds,
      active,
      jobTitle:String(req.body.jobTitle||'').slice(0,100),phone:String(req.body.phone||'').slice(0,40),
      dashKind: normalizeDashKind(req.body?.dashKind),
      passwordHash: await bcrypt.hash(password, 12),
    });
    await applyUserUnitMembership(user);
    const fresh = await User.findById(user._id);
    await unitAccess(fresh);
    res.status(201).json(publicUser(fresh));
  } catch (err) {
    if (err?.code === 11000) throw new AppError('این نام کاربری وجود دارد', 409);
    throw err;
  }
}));

api.put('/users/:id', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('کاربر پیدا نشد', 404);
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('کاربر پیدا نشد', 404);
  const name = String(req.body?.name || user.name).trim();
  if (name.length < 2 || name.length > 80) throw new AppError('نام کاربر را وارد کنید');
  const role = normalizeRole(req.body?.role ?? user.role);
  if (user.role === 'admin' && user.active && role !== 'admin') {
    const admins = await User.countDocuments({ role: 'admin',active:true });
    if (admins <= 1) throw new AppError('نقش آخرین مدیر را نمی‌توان تغییر داد');
  }
  if(req.body.dashKind!==undefined)user.dashKind=normalizeDashKind(req.body.dashKind);
  if(req.body.jobTitle!==undefined)user.jobTitle=String(req.body.jobTitle).slice(0,100);
  if(req.body.phone!==undefined)user.phone=String(req.body.phone).slice(0,40);
  user.name = name;
  const originalRole=user.role;
  user.role = role;
  if(req.body.perms!==undefined||req.body.role!==undefined)user.perms = normalizePerms(role, req.body.perms??(req.body.role!==undefined&&req.body.role!==originalRole?undefined:user.perms));
  if(req.body.blocked!==undefined)user.blocked=normalizeBlocked(req.body.blocked);
  if (Array.isArray(req.body?.unitIds)) {
    user.unitIds = normalizeUnitIds(req.body.unitIds);
  }
  if (typeof req.body?.active === 'boolean') {
    if (String(user._id) === String(req.user._id) && !req.body.active) throw new AppError('نمی‌توانید خودتان را غیرفعال کنید');
    if (user.role === 'admin' && !req.body.active) {
      const admins = await User.countDocuments({ role: 'admin', active: true });
      if (admins <= 1) throw new AppError('آخرین مدیر فعال را نمی‌توان غیرفعال کرد');
    }
    user.active = req.body.active;
  }
  const password = String(req.body?.password || '');
  if (password) {
    if (password.length < 5 || password.length > 72) throw new AppError('رمز کاربر باید بین ۵ تا ۷۲ کاراکتر باشد');
    user.passwordHash = await bcrypt.hash(password, 12);
  }
  await user.save();
  await applyUserUnitMembership(user);
  const fresh = await User.findById(user._id);
  await unitAccess(fresh);
  res.json(publicUser(fresh));
}));

api.delete('/users/:id', requireAuth, requirePerm('admin'), wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('کاربر پیدا نشد', 404);
  if (String(req.user._id) === req.params.id) throw new AppError('نمی‌توانید کاربر خودتان را حذف کنید');
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('کاربر پیدا نشد', 404);
  if (user.role === 'admin' && user.active) {
    const admins = await User.countDocuments({ role: 'admin',active:true });
    if (admins <= 1) throw new AppError('آخرین مدیر را نمی‌توان حذف کرد');
  }
  await syncUserUnits(user._id, []);
  await user.deleteOne();
  res.json({ ok: true });
}));

api.post('/users/:id/impersonate', requireAuth, wrap(async (req, res) => {
  if (!isSystemAdmin(req.user) || req.session?.impersonatorId) {
    throw new AppError('فقط مدیر سیستم می‌تواند وارد پرتال کاربران شود', 403);
  }
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('کاربر پیدا نشد', 404);
  if (String(req.user._id) === req.params.id) throw new AppError('همین حالا با این حساب وارد هستید');
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('کاربر پیدا نشد', 404);
  if (!target.active) throw new AppError('حساب این کاربر غیرفعال است');
  const adminId = String(req.user._id);
  const adminName = req.user.name || req.user.username || 'مدیر';
  const adminUser = req.user.username || '';
  await pulse(req, true);
  await new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
  req.session.userId = String(target._id);
  req.session.impersonatorId = adminId;
  await new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
  await unitAccess(target);
  req.user = target;
  await enter(req, target);
  await Activity.create({
    user: adminUser,
    actor: adminName,
    action: 'ورود به پرتال کاربر',
    target: String(target._id),
    details: `${adminName} وارد پرتال «${target.name}» (${target.username}) شد`.slice(0, 300),
  }).catch(() => {});
  res.json({ user: await sessionUser(target, req.session) });
}));

api.get('/referral-sources', requireAuth, wrap(async (req,res)=>{
  if(!hasPerm(req.user,'dash'))throw new AppError('دسترسی به میز کار لازم است',403);
  res.json(await LegalCase.distinct('sourceKey',{sourceKey:/^(inst:|res:|text:lead:)/}));
}));

const Reminder=mongoose.model('FollowReminder',new mongoose.Schema({_id:String,user:{type:String,index:true},key:String,until:Number},{versionKey:false}));
api.get('/follow-reminders',requireAuth,wrap(async(req,res)=>{
  res.json(await Reminder.find({user:String(req.user._id),until:{$gt:Date.now()}}).distinct('key'));
}));
// Check the selected reminder against current ownership, even when the open tab has an older dossier.
api.post('/follow-reminders/check',requireAuth,wrap(async(req,res)=>{
  const key=String(req.body?.key||'');
  const [kind,id,part,date]=key.split('|');
  if(!id||key.length>190)return res.json(false);
  if(kind==='lead'){
    if(!hasPerm(req.user,'lead')&&!hasPerm(req.user,'lead_write')&&!hasPerm(req.user,'admin'))return res.json(false);
    const {leadAliases}=await sessionUser(req.user);
    return res.json(Boolean(await Lead.exists({_id:id,rep:{$in:leadAliases},next:part,stage:{$lt:8}})));
  }
  if(kind!=='case'||!canInbox(req.user)&&!hasPerm(req.user,'legal'))return res.json(false);
  const doc=await LegalCase.findById(id).lean();
  if(!doc||doc.removedAt||doc.status==='done')return res.json(false);
  const c=serializeCase(doc),f=c.timeline.find(e=>e.type==='follow')||c.follows[0];
  const related=policy.referralParticipant(c,String(req.user._id),normalizeUnitIds(req.user.unitIds));
  if(!related||!f||String(f.id||'')!==part||f.next!==date)return res.json(false);
  res.json(canAccessCase(req.user,doc,hasPerm(req.user,'legal')?await legalUnitId():''));
}));
api.post('/follow-reminders',requireAuth,wrap(async(req,res)=>{
  const {key,action}=req.body||{};
  if(typeof key!=='string'||key.length>190||! /^(?:lead\|[a-z0-9]+|case\|[a-z0-9]+\|[a-z0-9_-]*)\|[0-9]{4}\/[0-9]{2}\/[0-9]{2}$/i.test(key)||!['snooze','ack'].includes(action))throw new AppError('یادآوری نامعتبر است');
  const user=String(req.user._id);
  await Reminder.updateOne({_id:user+'|'+key},{$setOnInsert:{user,key},$max:{until:action==='ack'?Number.MAX_SAFE_INTEGER:Date.now()+1800000}},{upsert:true});
  res.json({ok:true});
}));
api.get('/workcases', requireAuth, wrap(async (req, res) => {
  if (!canInbox(req.user)) throw new AppError('به صندوق ارجاعات دسترسی ندارید', 403);
  await syncInstallmentCasePayments(req.user.name || req.user.username).catch(() => {});
  res.json({
    cases: await listWorkCases(req.user, {
      status: req.query.status,
      unitId: req.query.unitId,
      unitCode: req.query.unitCode,
      mine: req.query.mine,
    }),
    stats: await workStats(req.user, {
      unitId: req.query.unitId,
      unitCode: req.query.unitCode,
    }),
  });
}));



api.delete('/workcases/:id', requireAuth, wrap(async (req, res) => {
  res.json(await deleteWorkCase(req.params.id, req.user));
}));

api.get('/workcases/:id', requireAuth, wrap(async (req, res) => {
  if (!canInbox(req.user)) throw new AppError('به صندوق ارجاعات دسترسی ندارید', 403);
  res.json(await getWorkCase(req.params.id, req.user));
}));

api.post('/workcases', requireAuth, wrap(async (req, res) => {
  if (!canRefer(req.user)) throw new AppError('اجازه ارجاع ندارید', 403);
  res.status(201).json(await createWorkCase(req.body || {}, req.user));
}));

api.post('/workcases/:id/seen', requireAuth, wrap(async (req,res)=>{
  if(!canInbox(req.user))throw new AppError('به صندوق ارجاعات دسترسی ندارید',403);
  res.json(await seeWorkNotice(req.params.id,req.body?.key,req.user));
}));

api.patch('/workcases/:id/status', requireAuth, wrap(async (req, res) => {
  if (!canInbox(req.user)) throw new AppError('به صندوق ارجاعات دسترسی ندارید', 403);
  res.json(await updateWorkStatus(req.params.id, req.body?.status, req.user));
}));

api.post('/workcases/:id/followups', requireAuth, wrap(async (req, res) => {
  if (!canInbox(req.user)) throw new AppError('به صندوق ارجاعات دسترسی ندارید', 403);
  res.status(201).json(await addWorkFollowUp(req.params.id, req.body || {}, req.user));
}));

api.post('/workcases/:id/transfer', requireAuth, wrap(async (req, res) => {
  if (!canInbox(req.user) && !canRefer(req.user)) throw new AppError('اجازه انتقال ندارید', 403);
  res.json(await transferWorkCase(req.params.id, req.body || {}, req.user));
}));

api.post('/workcases/:id/assign', requireAuth, wrap(async (req, res) => {
  if (!canInbox(req.user)) throw new AppError('اجازه واگذاری ندارید', 403);
  res.json(await assignWorkCase(req.params.id, req.body || {}, req.user));
}));

api.delete('/legal/cases/:id', requireAuth, wrap(async (req, res) => {
  res.json(await deleteWorkCase(req.params.id, req.user));
}));

api.get('/legal/cases', requireAuth, requirePerm('legal'), wrap(async (req, res) => {
  res.json({
    cases: await listLegalCases({ status: req.query.status }, req.user),
    stats: await legalStats(req.user),
    settings: await getAdminSettings(),
  });
}));

api.get('/legal/cases/:id', requireAuth, requirePerm('legal'), wrap(async (req, res) => {
  res.json(await getLegalCase(req.params.id, req.user));
}));

api.post('/legal/refer', requireAuth, wrap(async (req, res) => {
  if (!canRefer(req.user)) throw new AppError('اجازه ارجاع ندارید', 403);
  res.status(201).json(await referManual(req.body || {}, req.user));
}));

api.patch('/legal/cases/:id/status', requireAuth, requirePerm('legal'), wrap(async (req, res) => {
  res.json(await updateLegalStatus(req.params.id, req.body?.status, req.user));
}));

api.post('/legal/cases/:id/followups', requireAuth, requirePerm('legal'), wrap(async (req, res) => {
  res.status(201).json(await addFollowUp(req.params.id, req.body || {}, req.user));
}));

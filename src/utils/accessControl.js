export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  PASTOR: 'PASTOR',
  LEADER: 'LEADER',
  MEMBER: 'MEMBER',
  DEMO: 'DEMO'
};

export const PERMISSIONS = {
  MANAGE_MEMBERS: [ROLES.SUPER_ADMIN, ROLES.PASTOR],
  VIEW_FINANCE_DESK: [ROLES.SUPER_ADMIN, ROLES.PASTOR],
  VIEW_GIVING_PORTAL: [ROLES.SUPER_ADMIN, ROLES.PASTOR, ROLES.LEADER, ROLES.MEMBER],
  CONVERT_VISITOR: [ROLES.SUPER_ADMIN, ROLES.PASTOR, ROLES.LEADER],
  MARK_ATTENDANCE: [ROLES.SUPER_ADMIN, ROLES.PASTOR, ROLES.LEADER]
};

const ALL_ROLES = Object.values(ROLES);
const STAFF_ROLES = [ROLES.SUPER_ADMIN, ROLES.PASTOR];
const TAB_ROLES = {
  home: ALL_ROLES,
  profile: ALL_ROLES,
  reports: ALL_ROLES,
  help: ALL_ROLES,
  people: STAFF_ROLES.concat(ROLES.LEADER),
  church: STAFF_ROLES.concat(ROLES.LEADER),
  connect: STAFF_ROLES.concat(ROLES.LEADER),
  finance: PERMISSIONS.VIEW_GIVING_PORTAL,
  members: STAFF_ROLES.concat(ROLES.LEADER),
  visitors: PERMISSIONS.CONVERT_VISITOR,
  ministries: STAFF_ROLES.concat(ROLES.LEADER),
  events: STAFF_ROLES.concat(ROLES.LEADER),
  service_plans: STAFF_ROLES.concat(ROLES.LEADER),
  livestream: STAFF_ROLES.concat(ROLES.LEADER),
  broadcast: STAFF_ROLES.concat(ROLES.LEADER),
  prayer: STAFF_ROLES.concat(ROLES.LEADER),
  bible: STAFF_ROLES.concat(ROLES.LEADER)
};

const RESTRICTED_SUB_TABS = {
  vault: STAFF_ROLES,
  cloud: STAFF_ROLES,
  finance: STAFF_ROLES,
  payroll: STAFF_ROLES,
  income: STAFF_ROLES,
  expense: STAFF_ROLES,
  staff: STAFF_ROLES,
  ministry: STAFF_ROLES,
  assets: STAFF_ROLES,
  account: ALL_ROLES,
  theme: ALL_ROLES
};

export function hasPermission(role, permission) {
  return Boolean(PERMISSIONS[permission]?.includes(role));
}

export function canAccessTab(role, tabId) {
  return Boolean(TAB_ROLES[tabId]?.includes(role));
}

export function isRestrictedSubTab(role, subTabId) {
  return !RESTRICTED_SUB_TABS[subTabId]?.includes(role);
}

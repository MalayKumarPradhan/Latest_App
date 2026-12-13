import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, IconButton, Menu, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import ViewModeToggle from '../components/ViewModeToggle';
import {
  fetchManagedOperators,
  fetchManagedUsers,
  updateManagedUserRole,
  updateManagedUserStatus,
} from '../services/api';

const USER_ROLES = ['Passenger', 'Conductor', 'OperatorAdmin', 'SystemAdmin'];

function UserRoleRow({ account, currentUserId, disabled, onChange, onStatusChange }) {
  const [menuVisible, setMenuVisible] = useState(false);
  const isCurrentUser = Number(account.id) === Number(currentUserId);

  return (
    <View style={styles.tableRow}>
      <View style={[styles.tableCell, styles.idColumn]}>
        <Text variant="bodySmall" style={styles.userId}>{account.id}</Text>
      </View>
      <View style={[styles.tableCell, styles.accountColumn]}>
        <Text variant="titleSmall" style={styles.userName}>{account.name}</Text>
        <Text variant="bodySmall" style={styles.contact}>
          {account.email || account.phone || 'No contact information'}
        </Text>
        {account.email && account.phone ? (
          <Text variant="bodySmall" style={styles.contact}>{account.phone}</Text>
        ) : null}
        {account.operatorName ? (
          <Text variant="bodySmall" style={styles.contact}>Operator · {account.operatorName}</Text>
        ) : null}
      </View>
      <View style={[styles.tableCell, styles.roleColumn]}>
        <Menu
          visible={menuVisible}
          onDismiss={() => setMenuVisible(false)}
          anchor={
            <Button
              mode="outlined"
              icon="chevron-down"
              onPress={() => setMenuVisible(true)}
              disabled={disabled || isCurrentUser}
              accessibilityLabel={`Change role for ${account.name}`}
              compact
            >
              {account.role}
            </Button>
          }
        >
          {USER_ROLES.map((role) => (
            <Menu.Item
              key={role}
              title={role}
              disabled={role === account.role || (role === 'Conductor' && account.role !== 'Conductor')}
              onPress={() => {
                setMenuVisible(false);
                onChange(account, role);
              }}
            />
          ))}
        </Menu>
        {isCurrentUser ? (
          <Text variant="bodySmall" style={styles.hint}>You cannot change your own role.</Text>
        ) : null}
      </View>
      <View style={[styles.tableCell, styles.statusColumn]}>
        <Text variant="labelSmall" style={[styles.accountStatus, account.isActive ? styles.active : styles.inactive]}>
          {account.isActive ? 'Active' : 'Disabled'}
        </Text>
      </View>
      <View style={[styles.tableCell, styles.actionsColumn]}>
        <Button
          compact
          textColor={account.isActive ? '#B3261E' : '#166534'}
          onPress={() => onStatusChange(account)}
          disabled={disabled || isCurrentUser}
        >
          {account.isActive ? 'Disable account' : 'Enable account'}
        </Button>
      </View>
    </View>
  );
}

export default function UserRoleManagementScreen({ navigation }) {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [operators, setOperators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusReason, setStatusReason] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [operatorFilter, setOperatorFilter] = useState('');
  const [roleMenuVisible, setRoleMenuVisible] = useState(false);
  const [accountRoleMenuId, setAccountRoleMenuId] = useState(null);
  const [operatorMenuVisible, setOperatorMenuVisible] = useState(false);
  const [viewMode, setViewMode] = useState('list');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadUsers = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    setError('');
    try {
      const [managedUsers, managedOperators] = await Promise.all([
        fetchManagedUsers(),
        fetchManagedOperators(),
      ]);
      setUsers(managedUsers);
      const operatorOptions = new Map(managedOperators.map((operator) => [
        Number(operator.operatorId),
        operator,
      ]));
      managedUsers.forEach((account) => {
        if (account.operatorId && account.operatorName) {
          operatorOptions.set(Number(account.operatorId), {
            operatorId: Number(account.operatorId),
            operatorName: account.operatorName,
          });
        }
      });
      setOperators([...operatorOptions.values()]);
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
        requestError.message ||
        'Could not load users. Please try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    loadUsers(true);
  }, [loadUsers]));

  const refresh = () => {
    setRefreshing(true);
    loadUsers();
  };

  const changeRole = async (account, role) => {
    setUpdatingUserId(account.id);
    setError('');
    setMessage('');
    try {
      await updateManagedUserRole(account.id, role);
      setUsers((currentUsers) => currentUsers.map((currentUser) =>
        currentUser.id === account.id
          ? {
            ...currentUser,
            role,
            ...(role === 'Conductor' ? {} : { operatorId: null, operatorName: null }),
          }
          : currentUser
      ));
      setMessage('Role updated. Existing access tokens may remain active for up to 15 minutes.');
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
        requestError.message ||
        'Could not update this user role.'
      );
    } finally {
      setUpdatingUserId(null);
    }
  };

  const changeStatus = async () => {
    if (!statusTarget) return;
    setUpdatingStatusId(statusTarget.id);
    setError('');
    setMessage('');
    try {
      await updateManagedUserStatus(statusTarget.id, {
        isActive: !statusTarget.isActive,
        reason: statusReason.trim(),
      });
      setUsers((currentUsers) => currentUsers.map((currentUser) =>
        currentUser.id === statusTarget.id
          ? { ...currentUser, isActive: !statusTarget.isActive }
          : currentUser
      ));
      setMessage(statusTarget.isActive
        ? 'Account disabled. Active refresh tokens were revoked.'
        : 'Account enabled.');
      setStatusTarget(null);
      setStatusReason('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
        requestError.message ||
        'Could not update this account status.'
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const filteredUsers = useMemo(() => users.filter((account) =>
    (!roleFilter || account.role === roleFilter) &&
    (!operatorFilter || Number(account.operatorId) === Number(operatorFilter))
  ), [users, roleFilter, operatorFilter]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-left"
            mode="contained-tonal"
            onPress={() => navigation.goBack()}
            accessibilityLabel="Back"
          />
          <View style={styles.heading}>
            <Text variant="labelLarge" style={styles.eyebrow}>SYSTEM ADMIN</Text>
            <Text variant="headlineSmall" style={styles.title}>Manage user roles</Text>
          </View>
          <IconButton
            icon="refresh"
            onPress={refresh}
            disabled={refreshing || loading}
            accessibilityLabel="Refresh users"
          />
        </View>

        <Text variant="bodyMedium" style={styles.subtitle}>
          Assign Passenger, Conductor, OperatorAdmin, or SystemAdmin access.
          Create or assign conductor accounts in Manage Conductors. You cannot change your own role or demote the last active system administrator.
        </Text>
        <Button
          mode="contained-tonal"
          icon="account-group-outline"
          onPress={() => navigation.navigate('ConductorManagement')}
          style={styles.manageConductors}
        >
          Manage conductors
        </Button>
        <View style={styles.filters}>
          <Menu
            visible={roleMenuVisible}
            onDismiss={() => setRoleMenuVisible(false)}
            anchor={<Button mode="outlined" compact onPress={() => setRoleMenuVisible(true)}>Role · {roleFilter || 'All'}</Button>}
          >
            <Menu.Item title="All roles" onPress={() => { setRoleFilter(''); setRoleMenuVisible(false); }} />
            {USER_ROLES.map((role) => (
              <Menu.Item key={role} title={role} onPress={() => { setRoleFilter(role); setRoleMenuVisible(false); }} />
            ))}
          </Menu>
          <Menu
            visible={operatorMenuVisible}
            onDismiss={() => setOperatorMenuVisible(false)}
            anchor={<Button mode="outlined" compact onPress={() => setOperatorMenuVisible(true)}>Operator · {operators.find((operator) => String(operator.operatorId) === operatorFilter)?.operatorName || 'All'}</Button>}
          >
            <Menu.Item title="All operators" onPress={() => { setOperatorFilter(''); setOperatorMenuVisible(false); }} />
            {operators.map((operator) => (
              <Menu.Item
                key={operator.operatorId}
                title={operator.operatorName}
                onPress={() => { setOperatorFilter(String(operator.operatorId)); setOperatorMenuVisible(false); }}
              />
            ))}
          </Menu>
        </View>

        {message ? (
          <Card style={styles.messageCard}>
            <Card.Content>
              <Text variant="bodySmall" style={styles.messageText}>{message}</Text>
            </Card.Content>
          </Card>
        ) : null}

        {error ? (
          <Card style={styles.errorCard}>
            <Card.Content>
              <Text variant="bodyMedium" style={styles.errorText}>{error}</Text>
              <Button mode="text" onPress={refresh}>Try again</Button>
            </Card.Content>
          </Card>
        ) : null}

        <View style={styles.resultsHeader}>
          <Text variant="titleMedium" style={styles.userName}>
            {filteredUsers.length} {filteredUsers.length === 1 ? 'user' : 'users'}
          </Text>
          <ViewModeToggle
            mode={viewMode}
            onToggle={() => setViewMode((current) => current === 'table' ? 'list' : 'table')}
          />
        </View>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#6750A4" />
            <Text variant="bodyMedium" style={styles.subtitle}>Loading users…</Text>
          </View>
        ) : filteredUsers.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.userName}>No users found for these filters</Text>
            </Card.Content>
          </Card>
        ) : viewMode === 'table' ? (
          <Card style={styles.tableCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View style={styles.table}>
                <View style={[styles.tableRow, styles.tableHeader]}>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.idColumn]}>ID</Text>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.accountColumn]}>User</Text>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.roleColumn]}>Role</Text>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.statusColumn]}>Status</Text>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.actionsColumn]}>Actions</Text>
                </View>
                {filteredUsers.map((account) => (
                  <UserRoleRow
                    key={account.id}
                    account={account}
                    currentUserId={user?.id}
                    disabled={Boolean(updatingUserId || updatingStatusId)}
                    onChange={changeRole}
                    onStatusChange={(target) => {
                      setStatusTarget(target);
                      setStatusReason('');
                    }}
                  />
                ))}
              </View>
            </ScrollView>
          </Card>
        ) : (
          <View>
            {filteredUsers.map((account) => {
              const isCurrentUser = Number(account.id) === Number(user?.id);
              return (
                <Card key={account.id} style={styles.userListCard}>
                  <Card.Content>
                    <View style={styles.userListHeader}>
                      <View style={styles.userListCopy}>
                        <Text variant="titleMedium" style={styles.userName}>{account.name}</Text>
                        <Text variant="bodySmall" style={styles.contact}>
                          {account.email || account.phone || 'No contact information'}
                        </Text>
                        {account.email && account.phone ? (
                          <Text variant="bodySmall" style={styles.contact}>{account.phone}</Text>
                        ) : null}
                        {account.operatorName ? (
                          <Text variant="bodySmall" style={styles.contact}>Operator · {account.operatorName}</Text>
                        ) : null}
                      </View>
                      <Text variant="labelSmall" style={styles.userId}>#{account.id}</Text>
                    </View>
                    <View style={styles.userListControls}>
                      <Menu
                        visible={accountRoleMenuId === account.id}
                        onDismiss={() => setAccountRoleMenuId(null)}
                        anchor={
                          <Button
                            mode="outlined"
                            icon="chevron-down"
                            onPress={() => setAccountRoleMenuId(account.id)}
                            disabled={Boolean(updatingUserId || updatingStatusId) || isCurrentUser}
                            accessibilityLabel={`Change role for ${account.name}`}
                            compact
                          >
                            {account.role}
                          </Button>
                        }
                      >
                        {USER_ROLES.map((role) => (
                          <Menu.Item
                            key={role}
                            title={role}
                            disabled={role === account.role || (role === 'Conductor' && account.role !== 'Conductor')}
                            onPress={() => {
                              setAccountRoleMenuId(null);
                              changeRole(account, role);
                            }}
                          />
                        ))}
                      </Menu>
                      <View style={styles.userListStatus}>
                        <Text variant="labelSmall" style={[styles.accountStatus, account.isActive ? styles.active : styles.inactive]}>
                          {account.isActive ? 'Active' : 'Disabled'}
                        </Text>
                        <Button
                          compact
                          textColor={account.isActive ? '#B3261E' : '#166534'}
                          onPress={() => {
                            setStatusTarget(account);
                            setStatusReason('');
                          }}
                          disabled={Boolean(updatingUserId || updatingStatusId) || isCurrentUser}
                        >
                          {account.isActive ? 'Disable account' : 'Enable account'}
                        </Button>
                      </View>
                    </View>
                  </Card.Content>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal visible={Boolean(statusTarget)} transparent animationType="fade" onRequestClose={() => setStatusTarget(null)}>
        <View style={styles.backdrop}>
          <Card style={styles.statusModal}>
            <Card.Content>
              <Text variant="titleLarge" style={styles.userName}>
                {statusTarget?.isActive ? 'Disable account?' : 'Enable account?'}
              </Text>
              <Text variant="bodyMedium" style={styles.subtitle}>
                {statusTarget?.role === 'OperatorAdmin' && statusTarget?.isActive
                  ? 'Disabling a bus owner also disables their active buses. This is blocked while any journey is upcoming or in transit.'
                  : 'Disabling an account revokes active refresh tokens.'}
              </Text>
              <TextInput
                label="Reason"
                value={statusReason}
                onChangeText={setStatusReason}
                mode="outlined"
                maxLength={250}
                style={styles.reasonInput}
              />
              {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStatusTarget(null)} disabled={Boolean(updatingStatusId)}>Cancel</Button>
              <Button
                mode="contained"
                buttonColor={statusTarget?.isActive ? '#B3261E' : undefined}
                onPress={changeStatus}
                loading={Boolean(updatingStatusId)}
                disabled={!statusReason.trim() || Boolean(updatingStatusId)}
              >
                Confirm
              </Button>
            </Card.Actions>
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F3F4F8' },
  content: { padding: 18, paddingBottom: 36 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  heading: { flex: 1 },
  eyebrow: { color: '#6750A4', letterSpacing: 1 },
  title: { color: '#1D1B20', fontWeight: '700' },
  subtitle: { color: '#625B71', marginTop: 4 },
  manageConductors: { alignSelf: 'flex-start', marginTop: 12 },
  resultsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  userListCard: { backgroundColor: '#FFFBFE', borderRadius: 16, marginTop: 12 },
  userListHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  userListCopy: { flex: 1 },
  userListControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  userListStatus: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  loading: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  messageCard: { backgroundColor: '#E8F5E9', marginTop: 16 },
  messageText: { color: '#1B5E20' },
  errorCard: { backgroundColor: '#FCE8E6', marginTop: 16 },
  errorText: { color: '#B3261E' },
  emptyCard: { backgroundColor: '#FFFBFE', marginTop: 18 },
  tableCard: { backgroundColor: '#FFFBFE', borderRadius: 14, marginTop: 16, overflow: 'hidden' },
  table: { width: 790 },
  tableRow: {
    alignItems: 'center',
    borderBottomColor: '#E7E0EC',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    minHeight: 68,
  },
  tableHeader: { backgroundColor: '#F3F0F7', minHeight: 44 },
  tableCell: { justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 10 },
  headerCell: { color: '#49454F', paddingHorizontal: 8 },
  idColumn: { width: 58 },
  accountColumn: { width: 250 },
  roleColumn: { width: 190 },
  statusColumn: { width: 112 },
  actionsColumn: { width: 180 },
  userName: { color: '#1D1B20', fontWeight: '700' },
  contact: { color: '#625B71', marginTop: 4 },
  userId: { color: '#79747E', marginTop: 4 },
  hint: { color: '#79747E', marginTop: 8 },
  accountStatus: { borderRadius: 10, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, fontWeight: '700' },
  active: { backgroundColor: '#DCFCE7', color: '#166534' },
  inactive: { backgroundColor: '#F3F4F6', color: '#6B7280' },
  backdrop: { flex: 1, justifyContent: 'center', padding: 18, backgroundColor: 'rgba(0,0,0,0.45)' },
  statusModal: { backgroundColor: '#FFFBFE', borderRadius: 18 },
  reasonInput: { marginTop: 12, backgroundColor: '#FFFBFE' },
});

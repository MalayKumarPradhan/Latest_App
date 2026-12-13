import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, IconButton, Menu, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import ViewModeToggle from '../components/ViewModeToggle';
import {
  createManagedConductor,
  fetchConductorStatusHistory,
  fetchManagedBuses,
  fetchManagedConductors,
  fetchManagedOperators,
  updateManagedConductor,
} from '../services/api';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  password: '',
  operatorId: '',
  busId: '',
};

function getError(error, fallback) {
  return error.response?.data?.error || error.message || fallback;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString('en-IN');
}

export default function ConductorManagementScreen({ navigation }) {
  const { user } = useAuth();
  const isSystemAdmin = user?.role === 'SystemAdmin';
  const [conductors, setConductors] = useState([]);
  const [operators, setOperators] = useState([]);
  const [filterOperators, setFilterOperators] = useState([]);
  const [buses, setBuses] = useState([]);
  const [operatorFilter, setOperatorFilter] = useState('');
  const [operatorMenuVisible, setOperatorMenuVisible] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingConductor, setEditingConductor] = useState(null);
  const [statusConductor, setStatusConductor] = useState(null);
  const [statusReason, setStatusReason] = useState('');
  const [detailsConductor, setDetailsConductor] = useState(null);
  const [statusHistory, setStatusHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [viewMode, setViewMode] = useState('list');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError('');
    try {
      const filters = {
        systemAdmin: isSystemAdmin,
        ...(operatorFilter ? { operatorId: Number(operatorFilter) } : {}),
      };
      const [nextConductors, nextOperators, busResult] = await Promise.all([
        fetchManagedConductors(filters),
        fetchManagedOperators(),
        fetchManagedBuses(),
      ]);
      setConductors(nextConductors);
      setOperators(nextOperators);
      const filterOptions = new Map(nextOperators.map((operator) => [
        Number(operator.operatorId),
        operator,
      ]));
      nextConductors.forEach((conductor) => {
        if (conductor.operatorId && conductor.operatorName) {
          filterOptions.set(Number(conductor.operatorId), {
            operatorId: Number(conductor.operatorId),
            operatorName: conductor.operatorName,
          });
        }
      });
      setFilterOperators([...filterOptions.values()]);
      setBuses(busResult.items);
      setForm((current) => ({
        ...current,
        operatorId: current.operatorId || (nextOperators[0] ? String(nextOperators[0].operatorId) : ''),
      }));
    } catch (requestError) {
      setError(getError(requestError, 'Could not load conductors.'));
    } finally {
      setLoading(false);
    }
  }, [isSystemAdmin, operatorFilter]);

  useFocusEffect(useCallback(() => {
    loadData();
  }, [loadData]));

  const availableBuses = useMemo(() => buses.filter((bus) =>
    bus.isActive && Number(bus.operatorId) === Number(form.operatorId)
  ), [buses, form.operatorId]);
  const canChooseOperator = !editingConductor || (isSystemAdmin && !editingConductor.operatorId);

  const closeForm = () => {
    setFormVisible(false);
    setForm(EMPTY_FORM);
    setEditingConductor(null);
    setError('');
  };

  const openAddForm = () => {
    setEditingConductor(null);
    setForm({
      ...EMPTY_FORM,
      operatorId: operatorFilter || (operators[0] ? String(operators[0].operatorId) : ''),
    });
    setError('');
    setMessage('');
    setFormVisible(true);
  };

  const openEditForm = (conductor) => {
    setEditingConductor(conductor);
    setForm({
      ...EMPTY_FORM,
      name: conductor.name,
      email: conductor.email || '',
      phone: conductor.phone || '',
      operatorId: conductor.operatorId ? String(conductor.operatorId) : '',
      busId: conductor.busId ? String(conductor.busId) : '',
    });
    setError('');
    setFormVisible(true);
  };

  const saveConductor = async () => {
    setError('');
    setMessage('');
    if (!form.name.trim() || !form.operatorId || (!form.email.trim() && !form.phone.trim())) {
      setError('Enter the conductor name, choose an operator, and provide an email or phone.');
      return;
    }
    if (!editingConductor && !form.password) {
      setError('Enter an initial password for the conductor.');
      return;
    }
    setSaving(true);
    try {
      if (editingConductor) {
        await updateManagedConductor(editingConductor.id, {
          name: form.name.trim(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          busId: form.busId ? Number(form.busId) : null,
          ...(isSystemAdmin && !editingConductor.operatorId ? { operatorId: Number(form.operatorId) } : {}),
        });
        setMessage('Conductor details updated.');
      } else {
        await createManagedConductor({
          name: form.name.trim(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          password: form.password,
          operatorId: Number(form.operatorId),
          busId: form.busId ? Number(form.busId) : null,
        });
        setMessage('Conductor account created. Share the temporary password securely.');
      }
      closeForm();
      await loadData(false);
    } catch (requestError) {
      setError(getError(requestError, 'Could not save this conductor.'));
    } finally {
      setSaving(false);
    }
  };

  const saveStatus = async () => {
    if (!statusConductor) return;
    setSaving(true);
    setError('');
    try {
      await updateManagedConductor(statusConductor.id, {
        isActive: !statusConductor.isActive,
        reason: statusReason.trim(),
      });
      setStatusConductor(null);
      setStatusReason('');
      setMessage(statusConductor.isActive ? 'Conductor disabled and bus assignment cleared.' : 'Conductor enabled.');
      await loadData(false);
    } catch (requestError) {
      setError(getError(requestError, 'Could not update conductor status.'));
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (conductor) => {
    setDetailsConductor(conductor);
    setStatusHistory([]);
    setHistoryLoading(true);
    try {
      setStatusHistory(await fetchConductorStatusHistory(conductor.id));
    } catch (requestError) {
      setError(getError(requestError, 'Could not load conductor status history.'));
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <IconButton icon="arrow-left" mode="contained-tonal" onPress={() => navigation.goBack()} accessibilityLabel="Back" />
          <View style={styles.heading}>
            <Text variant="labelLarge" style={styles.eyebrow}>{isSystemAdmin ? 'SYSTEM ADMIN' : 'BUS OWNER'}</Text>
            <Text variant="headlineSmall" style={styles.title}>Manage conductors</Text>
          </View>
          <IconButton icon="refresh" onPress={() => loadData()} disabled={loading} accessibilityLabel="Refresh conductors" />
        </View>

        <Text variant="bodyMedium" style={styles.subtitle}>
          Add conductor accounts, assign an active bus, update contact details, and manage account access.
        </Text>

        {isSystemAdmin ? (
          <View style={styles.filterRow}>
            <Text variant="labelMedium" style={styles.filterLabel}>Operator</Text>
            <Menu
              visible={operatorMenuVisible}
              onDismiss={() => setOperatorMenuVisible(false)}
              anchor={
                <Button mode="outlined" compact onPress={() => setOperatorMenuVisible(true)}>
                  {filterOperators.find((operator) => String(operator.operatorId) === operatorFilter)?.operatorName || 'All operators'}
                </Button>
              }
            >
              <Menu.Item title="All operators" onPress={() => { setOperatorFilter(''); setOperatorMenuVisible(false); }} />
              {filterOperators.map((operator) => (
                <Menu.Item
                  key={operator.operatorId}
                  title={operator.operatorName}
                  onPress={() => {
                    setOperatorFilter(String(operator.operatorId));
                    setOperatorMenuVisible(false);
                  }}
                />
              ))}
            </Menu>
          </View>
        ) : null}

        <View style={styles.listToolbar}>
          <Button mode="contained" icon="account-plus-outline" onPress={openAddForm} disabled={!operators.length} style={styles.addButton}>
            Add conductor
          </Button>
          <ViewModeToggle
            mode={viewMode}
            onToggle={() => setViewMode((current) => current === 'table' ? 'list' : 'table')}
          />
        </View>

        {message ? <Text accessibilityRole="alert" style={styles.success}>{message}</Text> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#6750A4" />
            <Text variant="bodyMedium" style={styles.subtitle}>Loading conductors…</Text>
          </View>
        ) : conductors.length === 0 ? (
          <Card style={styles.emptyCard}><Card.Content><Text>No conductors found.</Text></Card.Content></Card>
        ) : viewMode === 'table' ? (
          <Card style={styles.tableCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View style={isSystemAdmin ? styles.adminTable : styles.operatorTable}>
                <View style={[styles.tableRow, styles.tableHeader]}>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.idColumn]}>ID</Text>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.conductorColumn]}>Conductor</Text>
                  {isSystemAdmin ? (
                    <Text variant="labelMedium" style={[styles.headerCell, styles.operatorColumn]}>Operator</Text>
                  ) : null}
                  <Text variant="labelMedium" style={[styles.headerCell, styles.busColumn]}>Assigned bus</Text>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.statusColumn]}>Status</Text>
                  <Text variant="labelMedium" style={[styles.headerCell, styles.actionsColumn]}>Actions</Text>
                </View>
                {conductors.map((conductor) => (
                  <View key={conductor.id} style={styles.tableRow}>
                    <View style={[styles.tableCell, styles.idColumn]}>
                      <Text variant="bodySmall" style={styles.muted}>{conductor.id}</Text>
                    </View>
                    <Pressable
                      style={[styles.tableCell, styles.conductorColumn]}
                      onPress={() => openDetails(conductor)}
                      accessibilityRole="button"
                      accessibilityLabel={`View details for ${conductor.name}`}
                    >
                      <Text variant="titleSmall" style={styles.name}>{conductor.name}</Text>
                      <Text variant="bodySmall" style={styles.muted}>
                        {conductor.email || conductor.phone || 'No contact information'}
                      </Text>
                      {conductor.email && conductor.phone ? (
                        <Text variant="bodySmall" style={styles.muted}>{conductor.phone}</Text>
                      ) : null}
                    </Pressable>
                    {isSystemAdmin ? (
                      <View style={[styles.tableCell, styles.operatorColumn]}>
                        <Text variant="bodySmall" style={styles.muted}>{conductor.operatorName || 'Unassigned'}</Text>
                      </View>
                    ) : null}
                    <View style={[styles.tableCell, styles.busColumn]}>
                      <Text variant="bodyMedium" style={styles.assignment}>
                        {conductor.busNumber ? `Bus ${conductor.busNumber}` : 'Unassigned'}
                      </Text>
                      {conductor.routeName ? (
                        <Text variant="bodySmall" style={styles.muted}>{conductor.routeName}</Text>
                      ) : null}
                    </View>
                    <View style={[styles.tableCell, styles.statusColumn]}>
                      <Text style={[styles.status, conductor.isActive ? styles.active : styles.inactive]}>
                        {conductor.isActive ? 'Active' : 'Disabled'}
                      </Text>
                    </View>
                    <View style={[styles.tableCell, styles.actionsColumn, styles.rowActions]}>
                      <Button compact onPress={() => openEditForm(conductor)} disabled={!conductor.isActive}>Edit / assign</Button>
                      <Button
                        compact
                        textColor={conductor.isActive ? '#B3261E' : '#166534'}
                        onPress={() => { setStatusConductor(conductor); setStatusReason(''); setError(''); }}
                      >
                        {conductor.isActive ? 'Disable' : 'Enable'}
                      </Button>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </Card>
        ) : (
          <View>
            {conductors.map((conductor) => (
              <Card key={conductor.id} style={styles.conductorListCard}>
                <Card.Content>
                  <Pressable
                    onPress={() => openDetails(conductor)}
                    accessibilityRole="button"
                    accessibilityLabel={`View details for ${conductor.name}`}
                  >
                    <Text variant="titleMedium" style={styles.name}>{conductor.name}</Text>
                    <Text variant="bodySmall" style={styles.muted}>
                      {conductor.email || conductor.phone || 'No contact information'}
                    </Text>
                    {conductor.email && conductor.phone ? (
                      <Text variant="bodySmall" style={styles.muted}>{conductor.phone}</Text>
                    ) : null}
                  </Pressable>
                  {isSystemAdmin ? (
                    <Text variant="bodySmall" style={styles.muted}>
                      Operator · {conductor.operatorName || 'Unassigned'}
                    </Text>
                  ) : null}
                  <Text variant="bodyMedium" style={styles.assignment}>
                    {conductor.busNumber ? `Bus ${conductor.busNumber}` : 'Unassigned'}
                  </Text>
                  {conductor.routeName ? (
                    <Text variant="bodySmall" style={styles.muted}>{conductor.routeName}</Text>
                  ) : null}
                  <View style={styles.conductorListFooter}>
                    <Text style={[styles.status, conductor.isActive ? styles.active : styles.inactive]}>
                      {conductor.isActive ? 'Active' : 'Disabled'}
                    </Text>
                    <View style={styles.rowActions}>
                      <Button compact onPress={() => openEditForm(conductor)} disabled={!conductor.isActive}>
                        Edit / assign
                      </Button>
                      <Button
                        compact
                        textColor={conductor.isActive ? '#B3261E' : '#166534'}
                        onPress={() => { setStatusConductor(conductor); setStatusReason(''); setError(''); }}
                      >
                        {conductor.isActive ? 'Disable' : 'Enable'}
                      </Button>
                    </View>
                  </View>
                </Card.Content>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={formVisible} transparent animationType="fade" onRequestClose={closeForm}>
        <View style={styles.backdrop}>
          <Card style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Card.Content>
                <Text variant="titleLarge" style={styles.modalTitle}>
                  {editingConductor ? 'Edit conductor' : 'Add conductor'}
                </Text>
                <TextInput label="Full name" value={form.name} onChangeText={(name) => setForm((current) => ({ ...current, name }))} mode="outlined" style={styles.input} />
                <TextInput label="Email (optional)" value={form.email} onChangeText={(email) => setForm((current) => ({ ...current, email }))} autoCapitalize="none" keyboardType="email-address" mode="outlined" style={styles.input} />
                <TextInput label="Phone number (optional)" value={form.phone} onChangeText={(phone) => setForm((current) => ({ ...current, phone }))} keyboardType="phone-pad" mode="outlined" style={styles.input} />
                {!editingConductor ? (
                  <>
                    <TextInput
                      label="Initial password"
                      value={form.password}
                      onChangeText={(password) => setForm((current) => ({ ...current, password }))}
                      secureTextEntry
                      autoCapitalize="none"
                      mode="outlined"
                      style={styles.input}
                    />
                    <Text variant="bodySmall" style={styles.muted}>
                      Use at least 8 characters with uppercase, lowercase, a number, and a special character.
                    </Text>
                  </>
                ) : null}
                <Text variant="labelMedium" style={styles.fieldLabel}>Operator</Text>
                {canChooseOperator ? (
                  <View style={styles.operatorChoices}>
                    {operators.map((operator) => (
                      <Button
                        key={operator.operatorId}
                        compact
                        mode={String(operator.operatorId) === form.operatorId ? 'contained-tonal' : 'text'}
                        onPress={() => setForm((current) => ({ ...current, operatorId: String(operator.operatorId), busId: '' }))}
                      >
                        {operator.operatorName}
                      </Button>
                    ))}
                  </View>
                ) : (
                  <Text variant="bodyMedium" style={styles.muted}>
                    {editingConductor?.operatorName || operators.find((operator) =>
                      Number(operator.operatorId) === Number(form.operatorId)
                    )?.operatorName || 'Operator not assigned'}
                  </Text>
                )}
                <Text variant="labelMedium" style={styles.fieldLabel}>Assigned bus (optional)</Text>
                <View style={styles.operatorChoices}>
                  <Button compact mode={!form.busId ? 'contained-tonal' : 'text'} onPress={() => setForm((current) => ({ ...current, busId: '' }))}>
                    Unassigned
                  </Button>
                  {availableBuses.map((bus) => (
                    <Button
                      key={bus.busId}
                      compact
                      mode={String(bus.busId) === form.busId ? 'contained-tonal' : 'text'}
                      onPress={() => setForm((current) => ({ ...current, busId: String(bus.busId) }))}
                    >
                      {bus.busNumber}
                    </Button>
                  ))}
                </View>
                {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
              </Card.Content>
            </ScrollView>
            <Card.Actions>
              <Button onPress={closeForm} disabled={saving}>Cancel</Button>
              <Button mode="contained" onPress={saveConductor} loading={saving} disabled={saving}>
                {editingConductor ? 'Save changes' : 'Create account'}
              </Button>
            </Card.Actions>
          </Card>
        </View>
      </Modal>

      <Modal visible={Boolean(statusConductor)} transparent animationType="fade" onRequestClose={() => setStatusConductor(null)}>
        <View style={styles.backdrop}>
          <Card style={styles.modalCard}>
            <Card.Content>
              <Text variant="titleLarge" style={styles.modalTitle}>
                {statusConductor?.isActive ? 'Disable conductor?' : 'Enable conductor?'}
              </Text>
              <Text variant="bodyMedium" style={styles.subtitle}>
                {statusConductor?.isActive
                  ? 'Disabling revokes refresh tokens and clears the assigned bus.'
                  : 'This restores login access. The conductor will remain unassigned until a bus is selected.'}
              </Text>
              <TextInput
                label="Reason"
                value={statusReason}
                onChangeText={setStatusReason}
                mode="outlined"
                maxLength={250}
                style={styles.input}
              />
              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStatusConductor(null)} disabled={saving}>Keep account</Button>
              <Button
                mode="contained"
                textColor={statusConductor?.isActive ? '#FFFFFF' : undefined}
                buttonColor={statusConductor?.isActive ? '#B3261E' : undefined}
                onPress={saveStatus}
                disabled={saving || !statusReason.trim()}
                loading={saving}
              >
                Confirm
              </Button>
            </Card.Actions>
          </Card>
        </View>
      </Modal>

      <Modal visible={Boolean(detailsConductor)} transparent animationType="fade" onRequestClose={() => setDetailsConductor(null)}>
        <View style={styles.backdrop}>
          <Card style={styles.modalCard}>
            <ScrollView>
              <Card.Content>
                <Text variant="titleLarge" style={styles.modalTitle}>{detailsConductor?.name}</Text>
                <Text style={styles.detail}>Operator · {detailsConductor?.operatorName || 'Unassigned'}</Text>
                <Text style={styles.detail}>Email · {detailsConductor?.email || 'Not provided'}</Text>
                <Text style={styles.detail}>Phone · {detailsConductor?.phone || 'Not provided'}</Text>
                <Text style={styles.detail}>
                  Assigned bus · {detailsConductor?.busNumber || 'Unassigned'}
                  {detailsConductor?.routeName ? ` · ${detailsConductor.routeName}` : ''}
                </Text>
                <Text style={styles.detail}>Status · {detailsConductor?.isActive ? 'Active' : 'Disabled'}</Text>
                <Text variant="titleSmall" style={styles.fieldLabel}>Status history</Text>
                {historyLoading ? <ActivityIndicator color="#6750A4" /> : statusHistory.length ? (
                  statusHistory.map((entry, index) => (
                    <Text key={`${entry.createdAt}-${index}`} style={styles.history}>
                      {entry.isActive ? 'Enabled' : 'Disabled'} · {formatDate(entry.createdAt)}
                      {'\n'}{entry.reason} · {entry.changedBy}
                    </Text>
                  ))
                ) : <Text style={styles.muted}>No status changes recorded.</Text>}
                {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
              </Card.Content>
            </ScrollView>
            <Card.Actions><Button onPress={() => setDetailsConductor(null)}>Close</Button></Card.Actions>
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
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  filterLabel: { color: '#49454F' },
  addButton: { marginTop: 16 },
  listToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  conductorListCard: { backgroundColor: '#FFFBFE', borderRadius: 16, marginTop: 12 },
  conductorListFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  loading: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  tableCard: { backgroundColor: '#FFFBFE', borderRadius: 14, marginTop: 16, overflow: 'hidden' },
  adminTable: { width: 1033 },
  operatorTable: { width: 853 },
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
  conductorColumn: { width: 240 },
  operatorColumn: { width: 180 },
  busColumn: { width: 220 },
  statusColumn: { width: 110 },
  actionsColumn: { width: 225 },
  rowActions: { alignItems: 'center', flexDirection: 'row' },
  emptyCard: { backgroundColor: '#FFFBFE', marginTop: 18 },
  name: { color: '#1D1B20', fontWeight: '700' },
  muted: { color: '#625B71', marginTop: 4 },
  status: { borderRadius: 10, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, fontWeight: '700' },
  active: { backgroundColor: '#DCFCE7', color: '#166534' },
  inactive: { backgroundColor: '#F3F4F6', color: '#6B7280' },
  assignment: { color: '#3F2B70', marginTop: 10 },
  success: { color: '#1B5E20', marginTop: 12 },
  error: { color: '#B3261E', marginTop: 10 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 18, backgroundColor: 'rgba(0,0,0,0.45)' },
  modalCard: { maxHeight: '90%', backgroundColor: '#FFFBFE', borderRadius: 18 },
  modalTitle: { color: '#1D1B20', fontWeight: '700', marginBottom: 10 },
  input: { marginTop: 10, backgroundColor: '#FFFBFE' },
  fieldLabel: { color: '#49454F', marginTop: 16, marginBottom: 7 },
  operatorChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  detail: { color: '#49454F', marginTop: 8 },
  history: { color: '#49454F', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E7E0EC', paddingVertical: 8 },
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, IconButton, Menu, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import ViewModeToggle from '../components/ViewModeToggle';
import {
  cancelManagedSchedule,
  createManagedSchedule,
  fetchManagedConductors,
  fetchManagedOperators,
  fetchManagedSchedules,
  updateManagedSchedule,
} from '../services/api';

function toLocalInput(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function getLocalDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getDateBoundKey(value) {
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return '';
}

function isConductorAvailableForJourney(conductor, departure, arrival) {
  const departureDate = getLocalDateKey(departure);
  const arrivalDate = getLocalDateKey(arrival);
  if (!departureDate || !arrivalDate) return false;
  const startDate = getDateBoundKey(conductor.assignmentStartDate);
  const endDate = getDateBoundKey(conductor.assignmentEndDate);
  return (!startDate || departureDate >= startDate) &&
    (!endDate || arrivalDate <= endDate);
}

function dateFromLocalInput(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateTime(value) {
  const date = dateFromLocalInput(value);
  if (!date) return 'Select date and time';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function replaceDateKeepingTime(value, pickedDate) {
  const current = dateFromLocalInput(value);
  if (!current) return toLocalInput(pickedDate);
  const combined = new Date(pickedDate);
  combined.setHours(current.getHours(), current.getMinutes(), 0, 0);
  return toLocalInput(combined);
}

function replaceTimeKeepingDate(value, pickedTime) {
  const current = dateFromLocalInput(value);
  if (!current) return toLocalInput(pickedTime);
  const combined = new Date(current);
  combined.setHours(pickedTime.getHours(), pickedTime.getMinutes(), 0, 0);
  return toLocalInput(combined);
}

function getError(error, fallback) {
  return error.response?.data?.error || error.message || fallback;
}

function dateKeyForFilter(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatFilterDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function ScheduleFilterMenu({ label, allLabel, value, options, onSelect }) {
  const [visible, setVisible] = useState(false);
  const selectedLabel = options.find((option) => option.value === value)?.label || allLabel;

  return (
    <Menu
      visible={visible}
      onDismiss={() => setVisible(false)}
      anchor={
        <Button mode="outlined" compact icon="chevron-down" onPress={() => setVisible(true)}>
          {label}: {value ? selectedLabel : allLabel}
        </Button>
      }
    >
      <Menu.Item
        title={allLabel}
        onPress={() => {
          setVisible(false);
          onSelect('');
        }}
      />
      {options.map((option) => (
        <Menu.Item
          key={option.value}
          title={option.label}
          onPress={() => {
            setVisible(false);
            onSelect(option.value);
          }}
        />
      ))}
    </Menu>
  );
}

function SortableTableHeader({ label, field, sortField, sortDirection, onPress, style }) {
  const indicator = sortField === field ? (sortDirection === 'asc' ? '↑' : '↓') : '↕';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sort by ${label}`}
      onPress={() => onPress(field)}
      style={[styles.sortableHeader, style]}
    >
      <Text numberOfLines={1} variant="labelMedium" style={styles.headerCell}>{label}</Text>
      <Text style={styles.sortIndicator}>{indicator}</Text>
    </Pressable>
  );
}

function getScheduleSortValue(schedule, field) {
  switch (field) {
    case 'route':
      return `${schedule.origin || ''} ${schedule.destination || ''} ${schedule.routeCode || ''} ${schedule.routeName || ''}`;
    case 'bus':
      return `${schedule.busNumber || ''} ${schedule.operatorName || ''}`;
    case 'departure':
      return new Date(schedule.departureDateTime).getTime();
    case 'arrival':
      return new Date(schedule.arrivalDateTime).getTime();
    case 'status':
      return getStatusLabel(schedule.scheduleStatus || '');
    default:
      return '';
  }
}

function getStatusStyle(status) {
  if (status === 'Cancelled') return styles.cancelled;
  if (status === 'Completed') return styles.completed;
  if (status === 'InTransit') return styles.inTransit;
  return styles.active;
}

function getStatusLabel(status) {
  return status === 'InTransit' ? 'On the way' : status;
}

function getCurrentScheduleStatus(schedule, now = Date.now()) {
  const status = schedule.scheduleStatus;
  if (status === 'Cancelled' || status === 'Completed') return status;
  if (status !== 'Scheduled' && status !== 'InTransit') return status;

  const departureTime = new Date(schedule.departureDateTime).getTime();
  const arrivalTime = new Date(schedule.arrivalDateTime).getTime();
  if (!Number.isFinite(departureTime) || !Number.isFinite(arrivalTime)) return status;
  if (arrivalTime <= now) return 'Completed';
  return departureTime <= now ? 'InTransit' : 'Scheduled';
}

export default function ScheduleManagementScreen({ navigation }) {
  const { user } = useAuth();
  const scrollRef = useRef(null);
  const [schedules, setSchedules] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [buses, setBuses] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [routeId, setRouteId] = useState(null);
  const [busId, setBusId] = useState(null);
  const [assignedConductorId, setAssignedConductorId] = useState('');
  const [conductors, setConductors] = useState([]);
  const [conductorsLoading, setConductorsLoading] = useState(false);
  const [conductorError, setConductorError] = useState('');
  const [conductorReloadKey, setConductorReloadKey] = useState(0);
  const [departure, setDeparture] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [arrival, setArrival] = useState(() => toLocalInput(new Date(Date.now() + 5 * 60 * 60 * 1000)));
  const [baseFare, setBaseFare] = useState('750');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortField, setSortField] = useState('');
  const [sortDirection, setSortDirection] = useState('asc');
  const [dateFilter, setDateFilter] = useState('');
  const [busFilter, setBusFilter] = useState('');
  const [routeFilter, setRouteFilter] = useState('');
  const [operatorFilter, setOperatorFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const [viewMode, setViewMode] = useState('list');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [routeMenuVisible, setRouteMenuVisible] = useState(false);
  const [busMenuVisible, setBusMenuVisible] = useState(false);
  const [conductorMenuVisible, setConductorMenuVisible] = useState(false);
  const [departurePickerMode, setDeparturePickerMode] = useState(null);
  const [arrivalPickerMode, setArrivalPickerMode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadSchedules = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError('');
    try {
      const data = await fetchManagedSchedules();
      const now = Date.now();
      setSchedules(data.schedules.map((schedule) => ({
        ...schedule,
        scheduleStatus: getCurrentScheduleStatus(schedule, now),
      })));
      setRoutes(data.routes);
      setBuses(data.buses);
      setCurrentPage(0);
    } catch (requestError) {
      setError(getError(requestError, 'Could not load journeys.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    loadSchedules();
    setConductorReloadKey((key) => key + 1);
  }, [loadSchedules]));

  const resetForm = () => {
    setEditingId(null);
    setRouteId(null);
    setBusId(null);
    setAssignedConductorId('');
    setDeparture(toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
    setArrival(toLocalInput(new Date(Date.now() + 5 * 60 * 60 * 1000)));
    setBaseFare('750');
    setFormVisible(false);
  };

  const openAddForm = () => {
    resetForm();
    setFormVisible(true);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const editSchedule = (schedule) => {
    setEditingId(schedule.scheduleId);
    setRouteId(schedule.routeId);
    setBusId(schedule.busId);
    setAssignedConductorId(schedule.assignedConductorId ? String(schedule.assignedConductorId) : '');
    setDeparture(toLocalInput(schedule.departureDateTime));
    setArrival(toLocalInput(schedule.arrivalDateTime));
    setBaseFare(String(Number(schedule.baseFare)));
    setFormVisible(true);
    setMessage('');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleDepartureChange = (event, date) => {
    if (!date) {
      setDeparturePickerMode(null);
      return;
    }
    if (departurePickerMode === 'date') {
      setDeparture((current) => replaceDateKeepingTime(current, date));
      setDeparturePickerMode('time');
    } else {
      setDeparture((current) => replaceTimeKeepingDate(current, date));
      setDeparturePickerMode(null);
    }
  };

  const handleArrivalChange = (event, date) => {
    if (!date) {
      setArrivalPickerMode(null);
      return;
    }
    if (arrivalPickerMode === 'date') {
      setArrival((current) => replaceDateKeepingTime(current, date));
      setArrivalPickerMode('time');
    } else {
      setArrival((current) => replaceTimeKeepingDate(current, date));
      setArrivalPickerMode(null);
    }
  };

  const handleBaseFareChange = (value) => {
    if (/^\d*$/.test(value)) setBaseFare(value);
  };

  const submitSchedule = async (payload) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      if (editingId) await updateManagedSchedule(editingId, payload);
      else await createManagedSchedule(payload);
      setMessage(editingId ? 'Journey updated.' : 'Journey scheduled.');
      resetForm();
      await loadSchedules(false);
    } catch (requestError) {
      setError(getError(requestError, 'Could not save the journey.'));
    } finally {
      setSaving(false);
    }
  };

  const reviewAndSaveSchedule = () => {
    setError('');
    setMessage('');
    const fare = Number(baseFare);
    if (!routeId || !busId || !departure || !arrival) {
      setError('Select a route and bus, then enter departure and arrival times.');
      return;
    }
    if (assignedConductorId &&
      !availableConductors.some((conductor) => String(conductor.id) === assignedConductorId)) {
      setError("The selected conductor is not assigned to this bus or is outside the conductor's assignment dates.");
      return;
    }
    if (!baseFare.trim() || !Number.isSafeInteger(fare) || fare < 0) {
      setError('Enter a non-negative whole-number base fare.');
      return;
    }
    const departureDate = new Date(departure);
    const arrivalDate = new Date(arrival);
    if (Number.isNaN(departureDate.getTime()) || Number.isNaN(arrivalDate.getTime())) {
      setError('Enter valid departure and arrival date/time values.');
      return;
    }
    if (departureDate <= new Date()) {
      setError('Journey departure must be in the future.');
      return;
    }
    if (arrivalDate <= departureDate) {
      setError('Arrival time must be after departure time.');
      return;
    }

    const payload = {
      routeId,
      busId,
      assignedConductorId: assignedConductorId ? Number(assignedConductorId) : null,
      departureDateTime: departureDate.toISOString(),
      arrivalDateTime: arrivalDate.toISOString(),
      baseFare: fare,
    };
    const summary = [
      `Route: ${selectedRoute?.routeCode || routeId} · ${selectedRoute?.origin || ''} → ${selectedRoute?.destination || ''}`,
      `Bus: ${selectedBus?.busNumber || busId}${selectedBus?.operatorName ? ` · ${selectedBus.operatorName}` : ''}`,
      `Conductor: ${selectedConductor?.name || 'Unassigned'}`,
      `Departure: ${formatDateTime(departure)}`,
      `Arrival: ${formatDateTime(arrival)}`,
      `Base fare: ₹${fare}`,
    ].join('\n');
    Alert.alert(
      editingId ? 'Confirm journey update?' : 'Confirm journey schedule?',
      summary,
      [
        { text: 'Back', style: 'cancel' },
        { text: editingId ? 'Update journey' : 'Submit journey', onPress: () => submitSchedule(payload) },
      ]
    );
  };

  const cancelSchedule = (schedule) => {
    Alert.alert(
      'Cancel journey?',
      `${schedule.routeCode} on bus ${schedule.busNumber} will no longer be bookable.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel journey',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              await cancelManagedSchedule(schedule.scheduleId);
              setMessage('Journey cancelled.');
              await loadSchedules(false);
            } catch (requestError) {
              setError(getError(requestError, 'Could not cancel the journey.'));
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  const selectedRoute = routes.find((route) => route.routeId === routeId);
  const availableBuses = useMemo(() => (selectedRoute ? buses : []), [buses, selectedRoute]);
  const selectedBus = buses.find((bus) => Number(bus.busId) === Number(busId));
  const selectedBusId = selectedBus?.busId;
  const selectedOperatorId = selectedBus?.operatorId;
  const selectedOperatorName = selectedBus?.operatorName;

  useEffect(() => {
    if (!selectedBusId || !selectedOperatorName) {
      setConductors([]);
      setConductorsLoading(false);
      setConductorError('');
      return undefined;
    }

    let active = true;
    setConductors([]);
    setConductorsLoading(true);
    setConductorError('');
    const loadConductors = async () => {
      let operatorId = Number(selectedOperatorId);
      if (!Number.isSafeInteger(operatorId) || operatorId <= 0) {
        const operators = await fetchManagedOperators();
        const operatorName = selectedOperatorName.trim().toLocaleLowerCase();
        operatorId = Number(operators.find((operator) =>
          operator.operatorName.trim().toLocaleLowerCase() === operatorName
        )?.operatorId);
      }
      if (!Number.isSafeInteger(operatorId) || operatorId <= 0) {
        throw new Error(`Could not find the operator record for ${selectedOperatorName}.`);
      }
      return fetchManagedConductors({
        systemAdmin: user?.role === 'SystemAdmin',
        operatorId,
      });
    };
    loadConductors().then((result) => {
      if (active) setConductors(result);
    }).catch((requestError) => {
      if (active) setConductorError(getError(requestError, 'Could not load conductors.'));
    }).finally(() => {
      if (active) setConductorsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [selectedBusId, selectedOperatorId, selectedOperatorName, user?.role, conductorReloadKey]);

  const availableConductors = useMemo(() => conductors.filter((conductor) =>
    conductor.isActive &&
    Number(conductor.busId) === Number(selectedBusId) && (
      Number.isSafeInteger(Number(selectedOperatorId)) && Number(selectedOperatorId) > 0
        ? Number(conductor.operatorId) === Number(selectedOperatorId)
        : conductor.operatorName?.trim().toLocaleLowerCase() === selectedOperatorName?.trim().toLocaleLowerCase()
    ) &&
    isConductorAvailableForJourney(conductor, departure, arrival)
  ), [arrival, conductors, departure, selectedBusId, selectedOperatorId, selectedOperatorName]);
  const selectedConductor = conductors.find((conductor) =>
    String(conductor.id) === assignedConductorId
  );
  const scheduleFilterOptions = useMemo(() => {
    const dates = [...new Set(schedules.map((schedule) => dateKeyForFilter(schedule.departureDateTime)).filter(Boolean))]
      .sort()
      .map((value) => ({ value, label: formatFilterDate(value) }));
    const busesById = new Map();
    const routesById = new Map();
    const operators = new Set();

    schedules.forEach((schedule) => {
      if (schedule.busNumber) {
        const value = String(schedule.busId || schedule.busNumber);
        busesById.set(value, { value, label: schedule.busNumber });
      }
      if (schedule.operatorName) operators.add(schedule.operatorName);

      const routeLabel = [schedule.routeCode, schedule.routeName || `${schedule.origin} → ${schedule.destination}`]
        .filter(Boolean)
        .join(' · ');
      if (routeLabel) {
        const value = String(schedule.routeId || routeLabel);
        routesById.set(value, { value, label: routeLabel });
      }
    });

    return {
      dates,
      buses: [...busesById.values()].sort((first, second) => first.label.localeCompare(second.label)),
      routes: [...routesById.values()].sort((first, second) => first.label.localeCompare(second.label)),
      operators: [...operators].sort((first, second) => first.localeCompare(second))
        .map((value) => ({ value, label: value })),
    };
  }, [schedules]);

  const handleSort = (field) => {
    setCurrentPage(0);
    if (sortField === field) {
      setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const filteredSchedules = useMemo(() => {
    const now = Date.now();
    const filtered = schedules
      .filter((schedule) =>
        (!statusFilter || schedule.scheduleStatus === statusFilter) &&
        (!dateFilter || dateKeyForFilter(schedule.departureDateTime) === dateFilter) &&
        (!busFilter || String(schedule.busId || schedule.busNumber) === busFilter) &&
        (!routeFilter || String(schedule.routeId || [schedule.routeCode, schedule.routeName || `${schedule.origin} → ${schedule.destination}`].filter(Boolean).join(' · ')) === routeFilter) &&
        (!operatorFilter || schedule.operatorName === operatorFilter)
      )
      .map((schedule, index) => ({
        schedule,
        index,
        departureTime: new Date(schedule.departureDateTime).getTime(),
      }));

    filtered.sort((first, second) => {
      if (sortField) {
        const firstValue = getScheduleSortValue(first.schedule, sortField);
        const secondValue = getScheduleSortValue(second.schedule, sortField);
        const comparison = typeof firstValue === 'number' && typeof secondValue === 'number'
          ? firstValue - secondValue
          : String(firstValue).localeCompare(String(secondValue), undefined, { numeric: true, sensitivity: 'base' });
        return (comparison || first.schedule.scheduleId - second.schedule.scheduleId) *
          (sortDirection === 'asc' ? 1 : -1);
      }

      const firstUpcoming = first.schedule.scheduleStatus === 'Scheduled' && first.departureTime >= now;
      const secondUpcoming = second.schedule.scheduleStatus === 'Scheduled' && second.departureTime >= now;
      if (firstUpcoming !== secondUpcoming) return firstUpcoming ? -1 : 1;
      if (firstUpcoming && secondUpcoming) return first.departureTime - second.departureTime;
      return first.index - second.index;
    });

    return filtered.map(({ schedule }) => schedule);
  }, [schedules, statusFilter, dateFilter, busFilter, routeFilter, operatorFilter, sortField, sortDirection]);

  useEffect(() => {
    setCurrentPage(0);
  }, [statusFilter, dateFilter, busFilter, routeFilter, operatorFilter, sortField, sortDirection]);

  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredSchedules.length / pageSize));
  const visibleSchedules = filteredSchedules.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const upcomingCount = filteredSchedules.filter((schedule) =>
    schedule.scheduleStatus === 'Scheduled' &&
    new Date(schedule.departureDateTime).getTime() >= Date.now()
  ).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <IconButton icon="arrow-left" mode="contained-tonal" onPress={() => navigation.goBack()} />
          <View style={styles.heading}>
            <Text variant="labelLarge" style={styles.eyebrow}>
              {user?.role === 'SystemAdmin' ? 'SYSTEM ADMIN' : 'BUS OPERATOR'}
            </Text>
            <Text variant="headlineSmall" style={styles.title}>Manage journeys</Text>
            <Text variant="bodySmall" style={styles.headerSubtitle}>Plan departures and keep services on track.</Text>
          </View>
          <Button
            mode="contained"
            compact
            icon="plus"
            onPress={openAddForm}
            disabled={loading || saving}
            style={styles.addJourneyButton}
          >
            Add journey
          </Button>
          <IconButton icon="refresh" onPress={() => loadSchedules()} disabled={loading || saving} />
        </View>

        {error ? <Card style={styles.errorCard}><Card.Content><Text style={styles.errorText}>{error}</Text></Card.Content></Card> : null}
        {message ? <Card style={styles.messageCard}><Card.Content><Text style={styles.messageText}>{message}</Text></Card.Content></Card> : null}

        {formVisible ? <Card style={styles.formCard}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>{editingId ? 'Edit journey' : 'Schedule journey'}</Text>
            <Menu visible={routeMenuVisible} onDismiss={() => setRouteMenuVisible(false)}
              anchor={<Button mode="outlined" icon="chevron-down" onPress={() => setRouteMenuVisible(true)}
                style={styles.fieldButton} disabled={!routes.length}>
                {selectedRoute ? `${selectedRoute.routeCode} · ${selectedRoute.origin} → ${selectedRoute.destination}` : 'Select route'}
              </Button>}>
              {routes.map((route) => (
                <Menu.Item key={route.routeId} title={`${route.routeCode} · ${route.origin} → ${route.destination}`}
                  onPress={() => {
                    setRouteId(route.routeId);
                    setBusId(null);
                    setAssignedConductorId('');
                    setConductorMenuVisible(false);
                    setRouteMenuVisible(false);
                  }} />
              ))}
            </Menu>
            <Menu visible={busMenuVisible} onDismiss={() => setBusMenuVisible(false)}
              anchor={<Button mode="outlined" icon="chevron-down" onPress={() => setBusMenuVisible(true)}
                style={styles.fieldButton} disabled={!selectedRoute || !availableBuses.length}>
                {!selectedRoute
                  ? 'Select route first'
                  : selectedBus
                    ? `${selectedBus.busNumber} · ${selectedBus.operatorName}`
                    : availableBuses.length ? 'Select bus' : 'No buses available'}
              </Button>}>
              {availableBuses.map((bus) => (
                <Menu.Item key={bus.busId} title={`${bus.busNumber} · ${bus.operatorName} · ${bus.busType}`}
                  onPress={() => {
                    setBusId(bus.busId);
                    setAssignedConductorId('');
                    setBusMenuVisible(false);
                  }} />
              ))}
            </Menu>
            <Text variant="labelMedium" style={styles.fieldLabel}>
              {selectedBus
                ? `Assigned conductor · ${selectedBus.operatorName} (optional)`
                : 'Assigned conductor (optional)'}
            </Text>
            {!selectedBus ? (
              <Text variant="bodySmall" style={styles.formHint}>
                Select a route and bus to load active conductors assigned to that bus and available for these journey dates.
              </Text>
            ) : conductorsLoading ? (
              <View style={styles.conductorLoading}>
                <ActivityIndicator size="small" color="#6750A4" />
                <Text variant="bodySmall" style={styles.formHint}>Loading conductors…</Text>
              </View>
            ) : conductorError ? (
              <View style={styles.conductorMessage}>
                <Text variant="bodySmall" style={styles.conductorError}>{conductorError}</Text>
                <Button compact onPress={() => setConductorReloadKey((key) => key + 1)}>Retry</Button>
              </View>
            ) : availableConductors.length ? (
              <Menu
                visible={conductorMenuVisible}
                onDismiss={() => setConductorMenuVisible(false)}
                anchor={
                  <Button
                    mode="outlined"
                    icon="account-outline"
                    onPress={() => setConductorMenuVisible(true)}
                    style={styles.fieldButton}
                  >
                    {selectedConductor?.name || 'Select conductor (optional)'}
                  </Button>
                }
              >
                <Menu.Item
                  title="Unassigned"
                  onPress={() => {
                    setAssignedConductorId('');
                    setConductorMenuVisible(false);
                  }}
                />
                {availableConductors.map((conductor) => (
                  <Menu.Item
                    key={conductor.id}
                    title={`${conductor.name}${conductor.busNumber ? ` · Bus ${conductor.busNumber}` : ''}${conductor.phone ? ` · ${conductor.phone}` : ''}`}
                    onPress={() => {
                      setAssignedConductorId(String(conductor.id));
                      setConductorMenuVisible(false);
                    }}
                  />
                ))}
              </Menu>
            ) : (
              <View style={styles.conductorMessage}>
                <Text variant="bodySmall" style={styles.formHint}>
                  No active conductors assigned to bus {selectedBus.busNumber} are available for this journey's dates. Check the conductor's assignment date range on the Manage conductors page.
                  {selectedConductor ? ` Current assignment: ${selectedConductor.name}.` : ''}
                </Text>
                {assignedConductorId ? (
                  <Button compact onPress={() => setAssignedConductorId('')}>Clear assignment</Button>
                ) : null}
                <Button
                  compact
                  mode="outlined"
                  icon="account-plus-outline"
                  onPress={() => navigation.navigate('ConductorManagement')}
                >
                  Manage conductors
                </Button>
              </View>
            )}
            <Button
              mode="outlined"
              icon="calendar-clock"
              onPress={() => setDeparturePickerMode('date')}
              style={styles.fieldButton}
              contentStyle={styles.dateButtonContent}
            >
              Departure: {formatDateTime(departure)}
            </Button>
            {departurePickerMode ? (
              <DateTimePicker
                value={dateFromLocalInput(departure) || new Date()}
                mode={departurePickerMode}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={handleDepartureChange}
              />
            ) : null}
            <Button
              mode="outlined"
              icon="calendar-clock"
              onPress={() => setArrivalPickerMode('date')}
              style={styles.fieldButton}
              contentStyle={styles.dateButtonContent}
            >
              Arrival: {formatDateTime(arrival)}
            </Button>
            {arrivalPickerMode ? (
              <DateTimePicker
                value={dateFromLocalInput(arrival) || dateFromLocalInput(departure) || new Date()}
                mode={arrivalPickerMode}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={dateFromLocalInput(departure) || new Date()}
                onChange={handleArrivalChange}
              />
            ) : null}
            <TextInput label="Base fare (whole number)" value={baseFare} onChangeText={handleBaseFareChange}
              keyboardType="number-pad" mode="outlined" style={styles.input} />
            <View style={styles.formActions}>
              <Button mode="outlined" onPress={resetForm} disabled={saving}>Cancel</Button>
              <Button mode="contained" onPress={reviewAndSaveSchedule} loading={saving} disabled={saving || loading}>
                {editingId ? 'Save journey' : 'Schedule journey'}
              </Button>
            </View>
          </Card.Content>
        </Card>
          : null}

        <View style={styles.resultsHeader}>
          <View style={styles.resultsHeading}>
            <Text variant="titleLarge" style={styles.listTitle}>Scheduled journey</Text>
            <Text variant="bodySmall" style={styles.resultsSummary}>
              {filteredSchedules.length} {filteredSchedules.length === 1 ? 'journey' : 'journeys'} · {upcomingCount} upcoming
            </Text>
          </View>
          <ViewModeToggle
            mode={viewMode}
            onToggle={() => setViewMode((current) => current === 'table' ? 'list' : 'table')}
          />
        </View>

        <Card style={styles.filtersCard}>
          <Card.Content>
            <View style={styles.filterHeader}>
              <Button
                compact
                mode="text"
                icon="filter-variant"
                onPress={() => setFiltersVisible((visible) => !visible)}
                accessibilityLabel={filtersVisible ? 'Collapse journey filters' : 'Expand journey filters'}
              >
                Filter journeys
              </Button>
              <View style={styles.filterHeaderActions}>
                {filtersVisible ? (
                  <Button
                    compact
                    mode="text"
                    disabled={!statusFilter && !dateFilter && !busFilter && !routeFilter && !operatorFilter}
                    onPress={() => {
                      setStatusFilter('');
                      setDateFilter('');
                      setBusFilter('');
                      setRouteFilter('');
                      setOperatorFilter('');
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null}
                <IconButton
                  icon={filtersVisible ? 'chevron-up' : 'chevron-down'}
                  onPress={() => setFiltersVisible((visible) => !visible)}
                  accessibilityLabel={filtersVisible ? 'Collapse journey filters' : 'Expand journey filters'}
                />
              </View>
            </View>
            {filtersVisible ? (
            <View style={styles.filterControls}>
              <ScheduleFilterMenu
                label="Status"
                allLabel="All statuses"
                value={statusFilter}
                options={[
                  { value: 'Scheduled', label: 'Scheduled' },
                  { value: 'InTransit', label: 'On the way' },
                  { value: 'Completed', label: 'Completed' },
                  { value: 'Cancelled', label: 'Cancelled' },
                ]}
                onSelect={setStatusFilter}
              />
              <ScheduleFilterMenu
                label="Date"
                allLabel="All dates"
                value={dateFilter}
                options={scheduleFilterOptions.dates}
                onSelect={setDateFilter}
              />
              <ScheduleFilterMenu
                label="Bus name"
                allLabel="All buses"
                value={busFilter}
                options={scheduleFilterOptions.buses}
                onSelect={setBusFilter}
              />
              <ScheduleFilterMenu
                label="Route"
                allLabel="All routes"
                value={routeFilter}
                options={scheduleFilterOptions.routes}
                onSelect={setRouteFilter}
              />
              <ScheduleFilterMenu
                label="Operator"
                allLabel="All operators"
                value={operatorFilter}
                options={scheduleFilterOptions.operators}
                onSelect={setOperatorFilter}
              />
            </View>
            ) : null}
          </Card.Content>
        </Card>
        {loading ? <ActivityIndicator size="large" color="#6750A4" style={styles.loader} /> :
          filteredSchedules.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Card.Content>
                <Text variant="titleMedium" style={styles.emptyTitle}>No journeys found</Text>
                <Text variant="bodySmall" style={styles.emptyText}>Try changing or clearing the selected filters.</Text>
              </Card.Content>
            </Card>
          ) : viewMode === 'table' ? (
            <Card style={styles.tableCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View style={styles.table}>
                  <View style={[styles.tableRow, styles.tableHeader]}>
                    <SortableTableHeader label="Route" field="route" sortField={sortField} sortDirection={sortDirection} onPress={handleSort} style={styles.routeColumn} />
                    <SortableTableHeader label="Bus / Operator" field="bus" sortField={sortField} sortDirection={sortDirection} onPress={handleSort} style={styles.busColumn} />
                    <SortableTableHeader label="Departure" field="departure" sortField={sortField} sortDirection={sortDirection} onPress={handleSort} style={styles.departureColumn} />
                    <SortableTableHeader label="Arrival / Fare" field="arrival" sortField={sortField} sortDirection={sortDirection} onPress={handleSort} style={styles.arrivalColumn} />
                    <SortableTableHeader label="Status" field="status" sortField={sortField} sortDirection={sortDirection} onPress={handleSort} style={styles.statusColumn} />
                    <Text variant="labelMedium" style={[styles.headerCell, styles.actionsColumn]}>Actions</Text>
                  </View>
                  {visibleSchedules.map((schedule, index) => (
                    <View
                      key={schedule.scheduleId}
                      style={[styles.tableRow, index % 2 === 1 ? styles.alternateRow : null]}
                    >
                      <View style={[styles.tableCell, styles.routeColumn]}>
                        <Text variant="titleSmall" style={styles.routeName}>{schedule.origin} → {schedule.destination}</Text>
                        <Text variant="bodySmall" style={styles.detail}>{schedule.routeCode} · {schedule.routeName}</Text>
                      </View>
                      <View style={[styles.tableCell, styles.busColumn]}>
                        <Text variant="bodyMedium" style={styles.detail}>Bus {schedule.busNumber}</Text>
                        <Text variant="bodySmall" style={styles.detail}>{schedule.operatorName}</Text>
                        <Text variant="bodySmall" style={styles.detail}>Conductor · {schedule.conductorName || 'Unassigned'}</Text>
                      </View>
                      <View style={[styles.tableCell, styles.departureColumn]}>
                        <Text variant="bodySmall" style={styles.detail}>
                          {new Date(schedule.departureDateTime).toLocaleString('en-IN')}
                        </Text>
                      </View>
                      <View style={[styles.tableCell, styles.arrivalColumn]}>
                        <Text variant="bodySmall" style={styles.detail}>
                          {new Date(schedule.arrivalDateTime).toLocaleString('en-IN')}
                        </Text>
                        <Text variant="bodySmall" style={styles.detail}>Fare ₹{Number(schedule.baseFare)}</Text>
                      </View>
                      <View style={[styles.tableCell, styles.statusColumn]}>
                        <Text variant="labelMedium" style={[styles.status, getStatusStyle(schedule.scheduleStatus)]}>
                          {getStatusLabel(schedule.scheduleStatus)}
                        </Text>
                      </View>
                      <View style={[styles.tableCell, styles.actionsColumn, styles.scheduleActions]}>
                        {schedule.scheduleStatus === 'Scheduled' ? (
                          <>
                            <Button compact mode="outlined" icon="pencil-outline" onPress={() => editSchedule(schedule)}>Edit</Button>
                            <Button compact mode="text" textColor="#B3261E" onPress={() => cancelSchedule(schedule)}>Cancel</Button>
                          </>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </Card>
          ) : (
            visibleSchedules.map((schedule) => {
              return (
                <Card key={schedule.scheduleId} style={styles.scheduleCard}>
                  <Card.Content>
                    <View style={styles.scheduleHeader}>
                      <View style={styles.scheduleCopy}>
                        <Text variant="titleMedium" style={styles.routeName}>{schedule.origin} → {schedule.destination}</Text>
                        <Text variant="bodySmall" style={styles.detail}>{schedule.routeCode} · {schedule.routeName}</Text>
                      </View>
                      <Text variant="labelMedium" style={[styles.status, getStatusStyle(schedule.scheduleStatus)]}>
                        {getStatusLabel(schedule.scheduleStatus)}
                      </Text>
                    </View>
                    <Text variant="bodyMedium" style={styles.detail}>
                      Bus {schedule.busNumber} · {schedule.operatorName}
                    </Text>
                    <Text variant="bodySmall" style={styles.detail}>
                      Conductor · {schedule.conductorName || 'Unassigned'}
                    </Text>
                    <Text variant="bodySmall" style={styles.detail}>
                      Departure: {new Date(schedule.departureDateTime).toLocaleString('en-IN')}
                    </Text>
                    <Text variant="bodySmall" style={styles.detail}>
                      Arrival: {new Date(schedule.arrivalDateTime).toLocaleString('en-IN')} · Fare ₹{Number(schedule.baseFare)}
                    </Text>
                    {schedule.scheduleStatus === 'Scheduled' ? (
                      <View style={styles.scheduleActions}>
                        <Button mode="outlined" icon="pencil-outline" onPress={() => editSchedule(schedule)}>Edit</Button>
                        <Button mode="text" textColor="#B3261E" onPress={() => cancelSchedule(schedule)}>Cancel</Button>
                      </View>
                    ) : null}
                  </Card.Content>
                </Card>
              );
            })
          )}
        {!loading ? (
          <View style={styles.pagination}>
            <Text variant="bodySmall" style={styles.detail}>
              Showing {filteredSchedules.length ? currentPage * pageSize + 1 : 0}–{Math.min((currentPage + 1) * pageSize, filteredSchedules.length)} of {filteredSchedules.length}
            </Text>
            <View style={styles.pageButtons}>
              <Button
                compact
                mode="outlined"
                onPress={() => setCurrentPage((page) => Math.max(0, page - 1))}
                disabled={currentPage === 0 || !filteredSchedules.length}
              >
                Previous
              </Button>
              <Text variant="bodySmall" style={styles.detail}>Page {currentPage + 1} of {pageCount}</Text>
              <Button
                compact
                mode="outlined"
                onPress={() => setCurrentPage((page) => Math.min(pageCount - 1, page + 1))}
                disabled={currentPage >= pageCount - 1 || !filteredSchedules.length}
              >
                Next
              </Button>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F4F9' },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 8 },
  heading: { flex: 1 },
  eyebrow: { color: '#6750A4', fontWeight: '700', letterSpacing: 1.2 },
  title: { color: '#1D1B20', fontWeight: '700', marginTop: 2 },
  headerSubtitle: { color: '#625B71', marginTop: 4 },
  addJourneyButton: { borderRadius: 12 },
  formCard: { backgroundColor: '#FFFBFE', borderColor: '#E8E3EF', borderRadius: 18, borderWidth: 1, marginBottom: 18, elevation: 1 },
  sectionTitle: { color: '#1D1B20', fontWeight: '700', marginBottom: 10 },
  fieldButton: { backgroundColor: '#FFFBFE', borderRadius: 12, marginBottom: 10 },
  dateButtonContent: { minHeight: 44, justifyContent: 'flex-start' },
  input: { backgroundColor: '#FFFBFE', marginBottom: 10 },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  resultsHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, marginTop: 4 },
  resultsHeading: { flex: 1, minWidth: 180 },
  listTitle: { color: '#1D1B20', fontWeight: '700' },
  resultsSummary: { color: '#625B71', marginTop: 3 },
  filtersCard: { backgroundColor: '#FFFBFE', borderColor: '#E8E3EF', borderRadius: 16, borderWidth: 1, marginBottom: 14, elevation: 1 },
  filterHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  filterHeaderActions: { alignItems: 'center', flexDirection: 'row' },
  filterControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldLabel: { color: '#49454F', marginBottom: 6 },
  formHint: { color: '#625B71', marginBottom: 10 },
  conductorLoading: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: 10 },
  conductorMessage: { alignItems: 'flex-start', marginBottom: 10 },
  conductorError: { color: '#B3261E', marginBottom: 6 },
  loader: { marginVertical: 36 },
  emptyCard: { backgroundColor: '#FFFBFE', borderColor: '#E8E3EF', borderRadius: 16, borderWidth: 1, marginTop: 8 },
  emptyTitle: { color: '#1D1B20', fontWeight: '700' },
  emptyText: { color: '#625B71', marginTop: 6 },
  scheduleCard: { backgroundColor: '#FFFBFE', borderColor: '#E8E3EF', borderRadius: 18, borderWidth: 1, marginBottom: 12, elevation: 1 },
  scheduleHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  scheduleCopy: { flex: 1 },
  tableCard: { backgroundColor: '#FFFBFE', borderColor: '#E8E3EF', borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: 'hidden', elevation: 1 },
  table: { width: 1120 },
  tableRow: {
    alignItems: 'center',
    borderBottomColor: '#E7E0EC',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    minHeight: 76,
  },
  tableHeader: { backgroundColor: '#F1EDF8', minHeight: 48 },
  alternateRow: { backgroundColor: '#FCFBFE' },
  tableCell: { justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 10 },
  headerCell: { color: '#49454F', fontWeight: '700', paddingHorizontal: 8 },
  sortableHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 48 },
  sortIndicator: { color: '#6750A4', fontSize: 14, fontWeight: '700', paddingRight: 8 },
  routeColumn: { width: 235 },
  busColumn: { width: 180 },
  departureColumn: { width: 180 },
  arrivalColumn: { width: 190 },
  statusColumn: { width: 120 },
  actionsColumn: { width: 215 },
  routeName: { color: '#1D1B20', fontWeight: '700' },
  detail: { color: '#625B71', marginTop: 5 },
  status: { borderRadius: 12, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden' },
  active: { backgroundColor: '#DCFCE7', color: '#166534' },
  inTransit: { backgroundColor: '#DBEAFE', color: '#1D4ED8' },
  completed: { backgroundColor: '#EDE9FE', color: '#5B21B6' },
  cancelled: { backgroundColor: '#F3F4F6', color: '#6B7280' },
  scheduleActions: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  pagination: { alignItems: 'center', backgroundColor: '#FFFBFE', borderColor: '#E8E3EF', borderRadius: 14, borderWidth: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginTop: 12, paddingHorizontal: 14, paddingVertical: 8 },
  pageButtons: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  errorCard: { backgroundColor: '#FCE8E6', borderRadius: 14, marginBottom: 12 },
  errorText: { color: '#B3261E' },
  messageCard: { backgroundColor: '#DDF7E3', borderRadius: 14, marginBottom: 12 },
  messageText: { color: '#166534' },
});

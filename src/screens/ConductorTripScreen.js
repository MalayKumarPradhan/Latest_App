import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button, Card, Menu, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  completeConductorTrip,
  createConductorWalkInTicket,
  fetchConductorScheduleDetails,
  fetchConductorScheduleSeats,
  markConductorStopReached,
  startConductorTrip,
} from '../services/api';

function getErrorMessage(error) {
  return error.response?.data?.error || error.message || 'The trip operation could not be completed.';
}

function StopPicker({ label, selectedId, options, onSelect, disabled }) {
  const [visible, setVisible] = useState(false);
  const selectedStop = options.find((stop) => stop.stopId === selectedId);
  return (
    <Menu
      visible={visible}
      onDismiss={() => setVisible(false)}
      anchor={(
        <Button
          mode="outlined"
          icon="chevron-down"
          onPress={() => setVisible(true)}
          disabled={disabled || !options.length}
          style={styles.stopPicker}
          contentStyle={styles.stopPickerContent}
        >
          {label}: {selectedStop?.name || 'Select stop'}
        </Button>
      )}
    >
      {options.map((stop) => (
        <Menu.Item
          key={stop.stopId}
          title={stop.name}
          onPress={() => {
            setVisible(false);
            onSelect(stop.stopId);
          }}
        />
      ))}
    </Menu>
  );
}

function SeatButton({ seat, selected, passengerGender, disabled, onPress }) {
  const genderAllowed = (!seat.isLadiesReserved || passengerGender === 'Female') &&
    (!seat.isMenReserved || passengerGender === 'Male');
  const unavailable = seat.isBooked || !genderAllowed;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Seat ${seat.seatNumber}${seat.isBooked ? ', booked' : ''}`}
      disabled={disabled || unavailable}
      onPress={onPress}
      style={[
        styles.seat,
        seat.isBooked ? styles.bookedSeat : styles.availableSeat,
        selected ? styles.selectedSeat : null,
        !genderAllowed && !seat.isBooked ? styles.restrictedSeat : null,
      ]}
    >
      <MaterialCommunityIcons
        name={seat.seatType === 'Sleeper' ? 'bed-outline' : 'seat'}
        size={17}
        color={seat.isBooked ? '#6B7280' : selected ? '#FFFFFF' : '#166534'}
      />
      <Text variant="labelSmall" style={[styles.seatLabel, selected ? styles.selectedSeatLabel : null]}>
        {seat.seatNumber}
      </Text>
    </Pressable>
  );
}

function roundCurrency(value) {
  return Math.round(value * 100) / 100;
}

export default function ConductorTripScreen({ navigation, route }) {
  const scheduleId = Number(route.params?.scheduleId || route.params?.schedule?.scheduleId);
  const [details, setDetails] = useState(null);
  const [seatMap, setSeatMap] = useState(null);
  const [selectedSeatId, setSelectedSeatId] = useState(null);
  const [boardingStopId, setBoardingStopId] = useState(null);
  const [droppingStopId, setDroppingStopId] = useState(null);
  const [passengerName, setPassengerName] = useState('');
  const [passengerAge, setPassengerAge] = useState('18');
  const [passengerGender, setPassengerGender] = useState('Other');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestInFlight = useRef(false);

  const loadTrip = useCallback(async (showLoading = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (showLoading) setLoading(true);
    try {
      const tripData = await fetchConductorScheduleDetails(scheduleId);
      const seatData = tripData.scheduleStatus === 'Completed'
        ? null
        : await fetchConductorScheduleSeats(scheduleId);
      setDetails(tripData);
      setSeatMap(seatData);
      setError('');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      if (showLoading) setLoading(false);
      requestInFlight.current = false;
    }
  }, [scheduleId]);

  useFocusEffect(useCallback(() => {
    loadTrip(true);
    const refreshTimer = setInterval(() => loadTrip(), 10000);
    return () => clearInterval(refreshTimer);
  }, [loadTrip]));

  const currentStopIndex = details?.stops.findIndex((stop) => stop.stopId === details.currentStopId) ?? -1;
  const nextStop = currentStopIndex >= 0 ? details?.stops[currentStopIndex + 1] : details?.stops[0];
  useEffect(() => {
    if (!details?.stops.length) return;
    const minimumBoardingIndex = details.scheduleStatus === 'InTransit'
      ? Math.max(currentStopIndex, 0)
      : 0;
    const currentBoardingIndex = details.stops.findIndex((stop) => stop.stopId === boardingStopId);
    const effectiveBoardingStopId = currentBoardingIndex >= minimumBoardingIndex
      ? boardingStopId
      : details.stops[minimumBoardingIndex]?.stopId;
    if (effectiveBoardingStopId !== boardingStopId) setBoardingStopId(effectiveBoardingStopId || null);
    const effectiveBoardingIndex = details.stops.findIndex((stop) => stop.stopId === effectiveBoardingStopId);
    const currentDroppingIndex = details.stops.findIndex((stop) => stop.stopId === droppingStopId);
    if (currentDroppingIndex <= effectiveBoardingIndex) {
      setDroppingStopId(details.stops[effectiveBoardingIndex + 1]?.stopId || null);
    }
  }, [boardingStopId, currentStopIndex, details, droppingStopId]);
  useEffect(() => {
    if (!selectedSeatId || !seatMap) return;
    const selectedSeat = seatMap.rows.flatMap((row) => [...row.leftSeats, ...row.rightSeats])
      .find((seat) => seat.seatId === selectedSeatId);
    const genderAllowed = selectedSeat &&
      (!selectedSeat.isLadiesReserved || passengerGender === 'Female') &&
      (!selectedSeat.isMenReserved || passengerGender === 'Male');
    if (!selectedSeat || selectedSeat.isBooked || !genderAllowed) setSelectedSeatId(null);
  }, [passengerGender, seatMap, selectedSeatId]);
  const boardingOptions = details
    ? details.stops.filter((stop) => details.scheduleStatus !== 'InTransit' ||
      details.stops.findIndex((item) => item.stopId === stop.stopId) >= currentStopIndex)
    : [];
  const boardingIndex = details?.stops.findIndex((stop) => stop.stopId === boardingStopId) ?? -1;
  const droppingOptions = details
    ? details.stops.filter((stop, index) => index > boardingIndex)
    : [];
  const boardingStop = details?.stops.find((stop) => stop.stopId === boardingStopId);
  const droppingStop = details?.stops.find((stop) => stop.stopId === droppingStopId);
  const estimatedAmount = useMemo(() => {
    if (!details || !seatMap || !boardingStop || !droppingStop) return null;
    const routeDistance = Number(details.routeDistanceKm);
    const segmentDistance = Number(droppingStop.distanceFromSourceKm) -
      Number(boardingStop.distanceFromSourceKm);
    if (!Number.isFinite(routeDistance) || routeDistance <= 0 ||
      !Number.isFinite(segmentDistance) || segmentDistance <= 0) return null;
    const segmentBase = roundCurrency(Number(details.baseFare) * segmentDistance / routeDistance);
    return roundCurrency(segmentBase * (1 + Number(seatMap.taxRate || 0) / 100));
  }, [boardingStop, details, droppingStop, seatMap]);

  const runTripAction = async (action) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await action();
      await loadTrip();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const issueWalkIn = async () => {
    if (!selectedSeatId || !passengerName.trim() || !boardingStopId || !droppingStopId) {
      setError('Choose an available seat, passenger name, boarding stop, and dropping stop.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const issuedTicket = await createConductorWalkInTicket(scheduleId, {
        seatId: selectedSeatId,
        boardingStopId,
        droppingStopId,
        passengerName: passengerName.trim(),
        passengerAge: Number(passengerAge),
        passengerGender,
        paymentMethod,
      });
      setTicket(issuedTicket);
      setSelectedSeatId(null);
      setPassengerName('');
      setNotice(`Ticket ${issuedTicket.pnr} issued. ${paymentMethod} is recorded as collected.`);
      await loadTrip();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const renderSeats = () => seatMap?.rows.map((row) => (
    <View key={row.rowNumber} style={styles.seatRow}>
      <View style={styles.seatGroup}>
        {row.leftSeats.map((seat) => (
          <SeatButton
            key={seat.seatId}
            seat={seat}
            selected={seat.seatId === selectedSeatId}
            passengerGender={passengerGender}
            disabled={saving}
            onPress={() => {
              setSelectedSeatId(seat.seatId);
              setTicket(null);
            }}
          />
        ))}
      </View>
      <Text variant="labelSmall" style={styles.aisle}>{row.rowNumber}</Text>
      <View style={styles.seatGroup}>
        {row.rightSeats.map((seat) => (
          <SeatButton
            key={seat.seatId}
            seat={seat}
            selected={seat.seatId === selectedSeatId}
            passengerGender={passengerGender}
            disabled={saving}
            onPress={() => {
              setSelectedSeatId(seat.seatId);
              setTicket(null);
            }}
          />
        ))}
      </View>
    </View>
  ));

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Button mode="text" icon="arrow-left" onPress={() => navigation.goBack()}>Back</Button>
          <Text variant="titleLarge" style={styles.title}>Trip operations</Text>
          <Button mode="text" icon="refresh" onPress={() => loadTrip(true)} disabled={loading || saving}>
            Refresh
          </Button>
        </View>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#6750A4" />
            <Text variant="bodyMedium" style={styles.muted}>Loading assigned trip…</Text>
          </View>
        ) : details ? (
          <>
            <Card style={styles.panel}>
              <Card.Content>
                <Text variant="labelLarge" style={styles.eyebrow}>ASSIGNED TRIP · {details.busNumber}</Text>
                <Text variant="titleLarge" style={styles.title}>{details.routeName || details.route}</Text>
                <Text variant="bodyMedium" style={styles.muted}>
                  {details.operator} · {details.busType} · {new Date(details.departureDateTime).toLocaleString('en-IN')}
                </Text>
                <Text variant="labelLarge" style={styles.status}>
                  {details.scheduleStatus}
                  {details.currentStopId
                    ? ` · Current stop: ${details.stops.find((stop) => stop.stopId === details.currentStopId)?.name || 'Unknown'}`
                    : ''}
                </Text>
              </Card.Content>
            </Card>

            {details.scheduleStatus === 'Scheduled' ? (
              <Button
                mode="contained"
                icon="bus-clock"
                onPress={() => runTripAction(() => startConductorTrip(scheduleId))}
                loading={saving}
                disabled={saving}
              >
                Start trip
              </Button>
            ) : null}

            {details.scheduleStatus === 'InTransit' ? (
              <Card style={styles.panel}>
                <Card.Content>
                  <Text variant="titleMedium" style={styles.sectionTitle}>Manual trip progress</Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Progress is recorded when you mark each next stop; no GPS feed is connected.
                  </Text>
                  {nextStop ? (
                    <Button
                      mode="contained"
                      icon="map-marker-check"
                      onPress={() => runTripAction(() => markConductorStopReached(scheduleId, nextStop.stopId))}
                      loading={saving}
                      disabled={saving}
                      style={styles.actionButton}
                    >
                      Mark reached: {nextStop.name}
                    </Button>
                  ) : null}
                  {currentStopIndex === details.stops.length - 1 ? (
                    <Button
                      mode="contained-tonal"
                      icon="check-circle-outline"
                      onPress={() => runTripAction(() => completeConductorTrip(scheduleId))}
                      loading={saving}
                      disabled={saving}
                      style={styles.actionButton}
                    >
                      Complete trip
                    </Button>
                  ) : null}
                  <View style={styles.stops}>
                    {details.stops.map((stop, index) => (
                      <View key={stop.stopId} style={styles.stopRow}>
                        <MaterialCommunityIcons
                          name={index <= currentStopIndex ? 'check-circle' : 'circle-outline'}
                          size={18}
                          color={index <= currentStopIndex ? '#2E7D32' : '#79747E'}
                        />
                        <Text variant="bodyMedium" style={styles.stopName}>{stop.name}</Text>
                        {index === currentStopIndex ? <Text variant="labelSmall" style={styles.currentLabel}>CURRENT</Text> : null}
                      </View>
                    ))}
                  </View>
                </Card.Content>
              </Card>
            ) : null}

            {details.scheduleStatus === 'InTransit' ? (
              <Card style={styles.panel}>
                <Card.Content>
                  <Text variant="titleMedium" style={styles.sectionTitle}>Online walk-in ticket</Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Select an open seat and route segment. Cash or UPI is recorded as collected; gateway settlement is not verified.
                  </Text>
                  <View style={styles.seatMap}>
                    {renderSeats()}
                  </View>
                  <View style={styles.formRow}>
                    <TextInput
                      label="Passenger name"
                      mode="outlined"
                      value={passengerName}
                      onChangeText={setPassengerName}
                      maxLength={100}
                      style={styles.formInput}
                    />
                    <TextInput
                      label="Age"
                      mode="outlined"
                      value={passengerAge}
                      onChangeText={setPassengerAge}
                      keyboardType="number-pad"
                      style={styles.ageInput}
                    />
                  </View>
                  <Text variant="labelMedium" style={styles.fieldLabel}>Passenger gender</Text>
                  <SegmentedButtons
                    value={passengerGender}
                    onValueChange={setPassengerGender}
                    buttons={[
                      { value: 'Female', label: 'Female' },
                      { value: 'Male', label: 'Male' },
                      { value: 'Other', label: 'Other' },
                    ]}
                  />
                  <View style={styles.formRow}>
                    <StopPicker
                      label="Board"
                      selectedId={boardingStopId}
                      options={boardingOptions}
                      onSelect={(stopId) => {
                        setBoardingStopId(stopId);
                        const nextDrop = details.stops.find((stop, index) =>
                          index > details.stops.findIndex((item) => item.stopId === stopId)
                        );
                        setDroppingStopId(nextDrop?.stopId || null);
                      }}
                      disabled={saving}
                    />
                    <StopPicker
                      label="Drop"
                      selectedId={droppingStopId}
                      options={droppingOptions}
                      onSelect={setDroppingStopId}
                      disabled={saving}
                    />
                  </View>
                  <Text variant="labelMedium" style={styles.fieldLabel}>Collected by</Text>
                  <SegmentedButtons
                    value={paymentMethod}
                    onValueChange={setPaymentMethod}
                    buttons={[
                      { value: 'Cash', label: 'Cash' },
                      { value: 'UPI', label: 'UPI' },
                    ]}
                  />
                  <Text variant="bodyMedium" style={styles.fareEstimate}>
                    {estimatedAmount === null ? 'Fare will be validated by the server.' : `Estimated fare: ₹${estimatedAmount.toFixed(2)}`}
                  </Text>
                  <Button
                    mode="contained"
                    icon="ticket-confirmation-outline"
                    onPress={issueWalkIn}
                    loading={saving}
                    disabled={saving || !selectedSeatId || !boardingStopId || !droppingStopId}
                    style={styles.actionButton}
                  >
                    Issue ticket
                  </Button>
                  {ticket ? (
                    <Card style={styles.ticketCard}>
                      <Card.Content>
                        <Text variant="titleSmall">Ticket issued · {ticket.pnr}</Text>
                        <Text variant="bodyMedium">
                          Seat {ticket.seatNumber} · ₹{Number(ticket.amount).toFixed(2)} · {ticket.paymentMethod}
                        </Text>
                      </Card.Content>
                    </Card>
                  ) : null}
                </Card.Content>
              </Card>
            ) : null}
          </>
        ) : null}

        {error ? (
          <Card style={styles.errorCard}>
            <Card.Content>
              <Text variant="bodyMedium" style={styles.errorText}>{error}</Text>
              <Button mode="text" onPress={() => loadTrip(true)}>Try again</Button>
            </Card.Content>
          </Card>
        ) : null}
        {notice ? <Text variant="bodySmall" style={styles.notice}>{notice}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F3F4F8' },
  content: { padding: 18, paddingBottom: 36, gap: 14 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  title: { color: '#1D1B20', fontWeight: '700' },
  eyebrow: { color: '#6750A4', letterSpacing: 0.8, marginBottom: 5 },
  panel: { backgroundColor: '#FFFBFE', borderRadius: 18 },
  status: { color: '#6750A4', marginTop: 10 },
  muted: { color: '#625B71', marginTop: 5 },
  sectionTitle: { color: '#1D1B20', fontWeight: '700' },
  actionButton: { marginTop: 12 },
  loading: { alignItems: 'center', gap: 12, paddingVertical: 36 },
  stops: { gap: 10, marginTop: 18 },
  stopRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  stopName: { color: '#49454F', flex: 1 },
  currentLabel: { color: '#2E7D32' },
  seatMap: { gap: 7, marginVertical: 14 },
  seatRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 4 },
  seatGroup: { flexDirection: 'row', gap: 3 },
  aisle: { color: '#79747E', width: 14, textAlign: 'center' },
  seat: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 38,
  },
  availableSeat: { backgroundColor: '#ECFDF5', borderColor: '#86EFAC' },
  bookedSeat: { backgroundColor: '#E5E7EB', borderColor: '#9CA3AF' },
  restrictedSeat: { opacity: 0.45 },
  selectedSeat: { backgroundColor: '#6750A4', borderColor: '#6750A4' },
  seatLabel: { color: '#166534', fontSize: 10 },
  selectedSeatLabel: { color: '#FFFFFF' },
  formRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  formInput: { flex: 1 },
  ageInput: { width: 90 },
  fieldLabel: { color: '#49454F', marginBottom: 6, marginTop: 12 },
  stopPicker: { flex: 1, minWidth: 0 },
  stopPickerContent: { justifyContent: 'space-between', paddingHorizontal: 8 },
  fareEstimate: { color: '#1D1B20', fontWeight: '600', marginTop: 12 },
  ticketCard: { backgroundColor: '#E8F5E9', marginTop: 12 },
  errorCard: { backgroundColor: '#FCE8E6' },
  errorText: { color: '#B3261E' },
  notice: { color: '#2E7D32' },
});

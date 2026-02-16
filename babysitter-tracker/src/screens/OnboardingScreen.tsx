import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { supabase } from '../utils/supabase';
import { useAuth } from '../contexts/AuthContext';

export function OnboardingScreen() {
  const { user, refreshHousehold } = useAuth();
  const [step, setStep] = useState<'choice' | 'create' | 'join'>('choice');
  const [householdName, setHouseholdName] = useState('');
  const [joinCode, setJoinCode] = useState(''); // household_id as join code
  const [loading, setLoading] = useState(false);

  const handleCreateHousehold = async () => {
    if (!householdName.trim()) {
      Alert.alert('Error', 'Please enter a household name.');
      return;
    }
    if (!user) return;

    setLoading(true);
    // Create household
    const { data: household, error: hError } = await supabase
      .from('households')
      .insert({ name: householdName.trim() })
      .select()
      .single();

    if (hError || !household) {
      Alert.alert('Error', hError?.message || 'Failed to create household.');
      setLoading(false);
      return;
    }

    // Add self as admin
    const { error: mError } = await supabase
      .from('household_members')
      .insert({
        household_id: household.id,
        user_id: user.id,
        role: 'admin',
        display_name: user.email?.split('@')[0] || 'Admin',
      });

    if (mError) {
      Alert.alert('Error', mError.message);
      setLoading(false);
      return;
    }

    // Create default settings
    const { error: sError } = await supabase
      .from('settings')
      .insert({
        household_id: household.id,
        hourly_rate: 20.00,
      });

    if (sError) {
      Alert.alert('Error', sError.message);
      setLoading(false);
      return;
    }

    await refreshHousehold();
    setLoading(false);
    Alert.alert(
      'Household Created',
      `Share this code with your sitter to join:\n\n${household.id}`,
    );
  };

  const handleJoinHousehold = async () => {
    if (!joinCode.trim()) {
      Alert.alert('Error', 'Please enter the household code.');
      return;
    }
    if (!user) return;

    setLoading(true);
    // Verify household exists
    const { data: household, error: hError } = await supabase
      .from('households')
      .select('id, name')
      .eq('id', joinCode.trim())
      .single();

    if (hError || !household) {
      Alert.alert('Error', 'Household not found. Check the code and try again.');
      setLoading(false);
      return;
    }

    // Add self as sitter
    const { error: mError } = await supabase
      .from('household_members')
      .insert({
        household_id: household.id,
        user_id: user.id,
        role: 'sitter',
        display_name: user.email?.split('@')[0] || 'Sitter',
      });

    if (mError) {
      Alert.alert('Error', mError.message);
      setLoading(false);
      return;
    }

    await refreshHousehold();
    setLoading(false);
  };

  if (step === 'create') {
    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Create Household</Text>
        <Text style={styles.subtitle}>
          You'll be the admin. You can invite your sitter after setup.
        </Text>

        <Text style={styles.label}>Household Name</Text>
        <TextInput
          style={styles.input}
          value={householdName}
          onChangeText={setHouseholdName}
          placeholder="e.g., Smith Family"
        />

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleCreateHousehold}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? 'Creating...' : 'Create Household'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.backBtn} onPress={() => setStep('choice')}>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (step === 'join') {
    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Join Household</Text>
        <Text style={styles.subtitle}>
          Enter the code from the family you're sitting for.
        </Text>

        <Text style={styles.label}>Household Code</Text>
        <TextInput
          style={styles.input}
          value={joinCode}
          onChangeText={setJoinCode}
          placeholder="Paste household ID here"
          autoCapitalize="none"
        />

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleJoinHousehold}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? 'Joining...' : 'Join as Sitter'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.backBtn} onPress={() => setStep('choice')}>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // Choice screen
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>Welcome!</Text>
      <Text style={styles.subtitle}>How would you like to get started?</Text>

      <TouchableOpacity
        style={styles.choiceCard}
        onPress={() => setStep('create')}
      >
        <Text style={styles.choiceTitle}>I'm a Parent (Admin)</Text>
        <Text style={styles.choiceDesc}>
          Create a new household and invite your babysitter
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.choiceCard, styles.choiceCardAlt]}
        onPress={() => setStep('join')}
      >
        <Text style={styles.choiceTitle}>I'm a Babysitter</Text>
        <Text style={styles.choiceDesc}>
          Join an existing household with a code from the parent
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F5F7FA',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#212121',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 32,
  },
  choiceCard: {
    backgroundColor: '#4A90D9',
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
  },
  choiceCardAlt: {
    backgroundColor: '#66BB6A',
  },
  choiceTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
  },
  choiceDesc: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  button: {
    backgroundColor: '#4A90D9',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  backBtn: {
    alignItems: 'center',
    marginTop: 16,
  },
  backText: {
    color: '#4A90D9',
    fontSize: 16,
    fontWeight: '600',
  },
});

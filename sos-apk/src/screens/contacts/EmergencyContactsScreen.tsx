import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { EmergencyContact, RootStackParamList } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { emergencyService } from '../../services/emergency.service';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { StatusBadge } from '../../components/common/StatusBadge';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { dialPhoneNumber } from '../../utils/phone';
import { sanitizeErrorMessage } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'EmergencyContacts'>;

export function EmergencyContactsScreen({ navigation }: Props) {
  const { user, refreshUser } = useAuth();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const loadContacts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await emergencyService.getEmergencyContacts(user);
      setContacts(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setRelationship('');
    setPhone('');
    setEmail('');
    setModalVisible(true);
  };

  const openEditModal = (contact: EmergencyContact) => {
    setEditingId(contact.id);
    setName(contact.name);
    setRelationship(contact.relationship);
    setPhone(contact.phone);
    setEmail(contact.email || '');
    setModalVisible(true);
  };

  const handleSaveForm = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('Required Fields', 'Please enter both a contact name and phone number.');
      return;
    }

    setModalVisible(false);
    setSaving(true);
    try {
      const updated = editingId
        ? await emergencyService.updateEmergencyContact(user, editingId, {
            name: name.trim(),
            relationship: relationship.trim() || 'Emergency Contact',
            phone: phone.trim(),
            email: email.trim() || undefined,
          })
        : await emergencyService.createEmergencyContact(user, {
            name: name.trim(),
            relationship: relationship.trim() || 'Family',
            phone: phone.trim(),
            email: email.trim() || undefined,
            isPrimary: contacts.length === 0,
            notificationConsent: true,
          });
      setContacts(updated);
      if (user) {
        refreshUser().catch(() => {});
      }
    } catch (err) {
      Alert.alert('Save Failed', sanitizeErrorMessage(err, 'Could not update emergency contacts.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSetPrimary = async (id: string) => {
    setSaving(true);
    try {
      const updated = await emergencyService.updateEmergencyContact(user, id, {
        isPrimary: true,
      });
      setContacts(updated);
      if (user) {
        refreshUser().catch(() => {});
      }
    } catch (err) {
      Alert.alert('Update Failed', sanitizeErrorMessage(err, 'Could not update primary contact.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (contact: EmergencyContact) => {
    Alert.alert(
      'Remove Contact',
      `Remove ${contact.name} from your emergency contacts?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              const updated = await emergencyService.deleteEmergencyContact(user, contact.id);
              setContacts(updated);
              if (user) {
                refreshUser().catch(() => {});
              }
            } catch (err) {
              Alert.alert(
                'Remove Failed',
                sanitizeErrorMessage(err, 'Could not remove emergency contact.')
              );
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Emergency Contacts"
        subtitle={user ? 'Synced with MediVault' : 'Stored locally on device'}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <AppButton
          title="Add Emergency Contact"
          onPress={openAddModal}
          variant="primary"
          icon="person-add"
          style={styles.addBtn}
        />

        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : contacts.length === 0 ? (
          <AppCard style={styles.emptyCard}>
            <Ionicons name="people-outline" size={38} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No Emergency Contacts</Text>
            <Text style={styles.emptyDesc}>
              Add trusted family members or friends so you can call them quickly or alert them during an active SOS.
            </Text>
          </AppCard>
        ) : (
          contacts.map((contact) => (
            <AppCard key={contact.id} style={styles.contactCard}>
              <View style={styles.topRow}>
                <View style={styles.flex1}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>{contact.name}</Text>
                    {contact.isPrimary ? (
                      <StatusBadge label="Primary" tone="danger" style={styles.primaryBadge} />
                    ) : null}
                  </View>
                  <Text style={styles.rel}>{contact.relationship}</Text>
                  <Text style={styles.phone}>{contact.phone}</Text>
                </View>

                <Pressable
                  onPress={() => dialPhoneNumber(contact.phone, contact.name)}
                  style={styles.callCircle}
                  accessibilityLabel={`Call ${contact.name}`}
                >
                  <Ionicons name="call" size={20} color={COLORS.textInverse} />
                </Pressable>
              </View>

              <View style={styles.actionsRow}>
                {!contact.isPrimary ? (
                  <Pressable
                    onPress={() => handleSetPrimary(contact.id)}
                    style={styles.smallAction}
                    disabled={saving}
                  >
                    <Ionicons name="star-outline" size={16} color={COLORS.secondary} />
                    <Text style={styles.smallActionText}>Set Primary</Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => openEditModal(contact)}
                  style={styles.smallAction}
                  disabled={saving}
                >
                  <Ionicons name="create-outline" size={16} color={COLORS.secondary} />
                  <Text style={styles.smallActionText}>Edit</Text>
                </Pressable>

                <Pressable
                  onPress={() => handleDelete(contact)}
                  style={styles.smallAction}
                  disabled={saving}
                >
                  <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                  <Text style={[styles.smallActionText, { color: COLORS.danger }]}>Remove</Text>
                </Pressable>
              </View>
            </AppCard>
          ))
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingId ? 'Edit Emergency Contact' : 'Add Emergency Contact'}
            </Text>

            <AppInput
              label="Full Name *"
              value={name}
              onChangeText={setName}
              placeholder="e.g., Priya Sharma"
            />

            <AppInput
              label="Relationship"
              value={relationship}
              onChangeText={setRelationship}
              placeholder="e.g., Spouse, Parent, Sibling"
            />

            <AppInput
              label="Phone Number *"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98765 43210"
              keyboardType="phone-pad"
            />

            <AppInput
              label="Email (Optional, for SOS alerts)"
              value={email}
              onChangeText={setEmail}
              placeholder="contact@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <AppButton
              title={editingId ? 'Save Changes' : 'Add Contact'}
              onPress={handleSaveForm}
              loading={saving}
              variant="primary"
            />
            <AppButton
              title="Cancel"
              onPress={() => setModalVisible(false)}
              variant="ghost"
              style={styles.cancelModalBtn}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  addBtn: { marginBottom: SPACING.lg },
  loader: { paddingVertical: SPACING.xxxl, alignItems: 'center' },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
    marginTop: SPACING.md,
  },
  emptyDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xs,
    maxWidth: 280,
  },
  contactCard: { marginBottom: SPACING.md },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flex1: { flex: 1, marginRight: SPACING.md },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  name: { ...TYPOGRAPHY.h3, color: COLORS.secondary },
  primaryBadge: { marginLeft: SPACING.sm },
  rel: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  phone: { ...TYPOGRAPHY.bodyMedium, color: COLORS.textPrimary, marginTop: 4 },
  callCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  smallAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  smallActionText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.secondary,
    marginLeft: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xxl,
    borderTopRightRadius: RADIUS.xxl,
    padding: SPACING.xxl,
  },
  modalTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.secondary,
    marginBottom: SPACING.lg,
  },
  cancelModalBtn: { marginTop: SPACING.xs },
});

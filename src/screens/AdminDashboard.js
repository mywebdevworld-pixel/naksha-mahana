import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, Image, StyleSheet, TextInput,
  TouchableOpacity, ActivityIndicator, Alert, RefreshControl,
  Modal, SafeAreaView, ScrollView,
} from 'react-native';
import {
  collection, query, orderBy, onSnapshot,
  deleteDoc, doc, getDocs, setDoc, serverTimestamp, getDoc, writeBatch,
} from 'firebase/firestore';
import * as ImagePicker from 'expo-image-picker';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { uploadImageToCloudinary } from '../config/cloudinary';

const TABS = ['All Uploads', 'Maktab List', 'Announcement'];

export default function AdminDashboard({ navigation }) {
  const { logout } = useAuth();
  const [uploads, setUploads] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [maktabs, setMaktabs] = useState([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedUpload, setSelectedUpload] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const [announcementSaved, setAnnouncementSaved] = useState('');
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [announcementImageUri, setAnnouncementImageUri] = useState(null); // local uri (new pick)
  const [announcementImageUrl, setAnnouncementImageUrl] = useState('');  // saved cloudinary url
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Live feed of all uploads
  useEffect(() => {
    const q = query(collection(db, 'uploads'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setUploads(items);
      setFiltered(items);
      setLoading(false);
      setRefreshing(false);
    });
    return unsub;
  }, []);

  // Auto-delete all uploads on the last day of the month (runs once per month)
  useEffect(() => {
    const autoDeleteIfLastDay = async () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      const isLastDay = tomorrow.getMonth() !== now.getMonth();
      if (!isLastDay) return;

      // Check if already cleared this month
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const clearSnap = await getDoc(doc(db, 'config', 'lastCleared'));
      if (clearSnap.exists() && clearSnap.data().monthKey === monthKey) return; // already done

      // Delete all uploads in batches
      const snap = await getDocs(collection(db, 'uploads'));
      if (!snap.empty) {
        const batchSize = 500;
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += batchSize) {
          const batch = writeBatch(db);
          docs.slice(i, i + batchSize).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }

      // Record that we cleared this month
      await setDoc(doc(db, 'config', 'lastCleared'), { monthKey, clearedAt: serverTimestamp() });
      Alert.alert('Monthly Reset', `All maktab uploads have been cleared for end of month (${monthKey}).`);
    };
    autoDeleteIfLastDay();
  }, []);

  // Fetch maktab list once
  useEffect(() => {
    getDocs(collection(db, 'maktabs')).then((snap) => {
      const list = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      list.sort((a, b) => a.name.localeCompare(b.name));
      setMaktabs(list);
    });
    // Load existing announcement
    getDoc(doc(db, 'config', 'announcement')).then((snap) => {
      if (snap.exists()) {
        setAnnouncement(snap.data().text || '');
        setAnnouncementSaved(snap.data().text || '');
        setAnnouncementImageUrl(snap.data().imageUrl || '');
      }
    });
  }, []);

  const pickAnnouncementImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please allow gallery access.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.length > 0) {
        setAnnouncementImageUri(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const saveAnnouncement = async () => {
    setAnnouncementSaving(true);
    try {
      let imageUrl = announcementImageUrl;
      // If admin picked a new image, upload it first
      if (announcementImageUri) {
        imageUrl = await uploadImageToCloudinary(announcementImageUri);
        setAnnouncementImageUrl(imageUrl);
        setAnnouncementImageUri(null);
      }
      await setDoc(doc(db, 'config', 'announcement'), {
        text: announcement.trim(),
        imageUrl: imageUrl || '',
        updatedAt: serverTimestamp(),
      });
      setAnnouncementSaved(announcement.trim());
      Alert.alert('Saved', 'Announcement updated successfully.');
    } catch (e) {
      Alert.alert('Error', 'Could not save announcement.');
    } finally {
      setAnnouncementSaving(false);
    }
  };

  const removeAnnouncementImage = async () => {
    Alert.alert('Remove Image', 'Remove the image from the announcement?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive', onPress: async () => {
          try {
            await setDoc(doc(db, 'config', 'announcement'), {
              text: announcement.trim(),
              imageUrl: '',
              updatedAt: serverTimestamp(),
            });
            setAnnouncementImageUrl('');
            setAnnouncementImageUri(null);
          } catch (e) {
            Alert.alert('Error', 'Could not remove image.');
          }
        },
      },
    ]);
  };

  const clearAnnouncement = async () => {
    Alert.alert('Clear Announcement', 'Remove the announcement from home page?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear', style: 'destructive', onPress: async () => {
          await setDoc(doc(db, 'config', 'announcement'), { text: '', imageUrl: '', updatedAt: serverTimestamp() });
          setAnnouncement('');
          setAnnouncementSaved('');
          setAnnouncementImageUrl('');
          setAnnouncementImageUri(null);
        }
      },
    ]);
  };

  // Filter logic
  useEffect(() => {
    let base = uploads;
    if (search.trim()) {
      base = base.filter((u) =>
        u.maktabName?.toLowerCase().includes(search.toLowerCase())
      );
    }
    setFiltered(base);
  }, [search, uploads]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((u) => u.id)));
    }
  };

  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    Alert.alert(
      'Delete Selected',
      `Delete ${selectedIds.size} selected upload(s)? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              const batch = writeBatch(db);
              selectedIds.forEach((id) => batch.delete(doc(db, 'uploads', id)));
              await batch.commit();
              setSelectedIds(new Set());
              setSelectMode(false);
            } catch (e) {
              Alert.alert('Error', 'Could not delete selected uploads.');
            }
          },
        },
      ]
    );
  };

  const handleDelete = (item) => {
    Alert.alert(
      'Delete Upload',
      `Delete this upload from "${item.maktabName}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'uploads', item.id));
            } catch (e) {
              Alert.alert('Error', 'Could not delete. Try again.');
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Logout from admin?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout', style: 'destructive', onPress: async () => {
          await logout();
          navigation.replace('Home');
        }
      },
    ]);
  };

  const clearFilter = () => {
    setSearch('');
  };

  // Stats
  const totalUploads = uploads.length;
  const uniqueMaktabs = [...new Set(uploads.map((u) => u.maktabName))].length;
  const noUploadMaktabs = maktabs.filter(
    (m) => !uploads.find((u) => u.maktabName === m.name)
  ).length;

  const renderUploadCard = ({ item }) => {
    const isSelected = selectedIds.has(item.id);
    return (
      <TouchableOpacity
        activeOpacity={selectMode ? 0.7 : 1}
        onPress={() => selectMode && toggleSelect(item.id)}
        style={[styles.card, selectMode && isSelected && styles.cardSelected]}
      >
        <View style={styles.cardHeader}>
          {selectMode && (
            <TouchableOpacity onPress={() => toggleSelect(item.id)} style={styles.checkbox}>
              <Text style={{ fontSize: 18 }}>{isSelected ? '☑' : '☐'}</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.maktabLabel}>{item.maktabName}</Text>
          <Text style={styles.dateLabel}>{formatDate(item.createdAt?.toDate())}</Text>
        </View>
        <TouchableOpacity onPress={() => !selectMode && setSelectedUpload(item)}>
          <Image source={{ uri: item.imageUrl }} style={styles.image} resizeMode="cover" />
        </TouchableOpacity>
        {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
        {!selectMode && (
          <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item)}>
            <Text style={styles.deleteBtnText}>🗑  Delete</Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  const renderMaktabRow = ({ item }) => {
    const count = uploads.filter((u) => u.maktabName === item.name).length;
    return (
      <View style={styles.maktabRow}>
        <View style={styles.maktabRowLeft}>
          <Text style={styles.maktabRowName}>{item.name}</Text>
          <Text style={styles.maktabRowEmail}>{item.email}</Text>
        </View>
        <View style={[styles.badge, count === 0 && styles.badgeZero]}>
          <Text style={[styles.badgeText, count === 0 && styles.badgeZeroText]}>
            {count} upload{count !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#8e44ad" /></View>;
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Admin Dashboard</Text>
          <Text style={styles.headerSub}>Naksha Mahana Portal</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={() => navigation.navigate('Home')} style={[styles.logoutBtn, { backgroundColor: '#2980b9' }]}>
            <Text style={styles.logoutText}>⌂ Home</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <StatBox label="Total Uploads" value={totalUploads} color="#2980b9" />
        <StatBox label="Active Maktabs" value={uniqueMaktabs} color="#27ae60" />
        <StatBox label="No Upload Yet" value={noUploadMaktabs} color="#e74c3c" />
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {TABS.map((t, i) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, activeTab === i && styles.activeTab]}
            onPress={() => { setActiveTab(i); clearFilter(); }}
          >
            <Text style={[styles.tabText, activeTab === i && styles.activeTabText]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Active filter banner - removed */}

      {/* Search (tab 0 only) */}
      {activeTab === 0 && (
        <TextInput
          style={styles.searchBar}
          placeholder="🔍  Search by maktab name..."
          value={search}
          onChangeText={setSearch}
          clearButtonMode="while-editing"
        />
      )}

      {/* Content */}
      <View style={{ flex: 1 }}>
      {activeTab === 0 ? (
        <View style={{ flex: 1 }}>
          <View style={styles.uploadToolbar}>
            <Text style={styles.countText}>{filtered.length} upload{filtered.length !== 1 ? 's' : ''}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {selectMode ? (
                <>
                  <TouchableOpacity style={styles.toolbarBtn} onPress={toggleSelectAll}>
                    <Text style={styles.toolbarBtnText}>
                      {selectedIds.size === filtered.length ? 'Deselect All' : 'Select All'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.toolbarBtn, styles.toolbarBtnDanger, selectedIds.size === 0 && styles.toolbarBtnDisabled]}
                    onPress={deleteSelected}
                    disabled={selectedIds.size === 0}
                  >
                    <Text style={styles.toolbarBtnText}>🗑 Delete ({selectedIds.size})</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.toolbarBtn, { backgroundColor: '#7f8c8d' }]} onPress={() => { setSelectMode(false); setSelectedIds(new Set()); }}>
                    <Text style={styles.toolbarBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity style={styles.toolbarBtn} onPress={() => setSelectMode(true)}>
                  <Text style={styles.toolbarBtnText}>☑ Select</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            renderItem={renderUploadCard}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => setRefreshing(true)} colors={['#8e44ad']} />
            }
            ListEmptyComponent={
              <View style={styles.empty}><Text style={styles.emptyText}>No uploads found.</Text></View>
            }
          />
        </View>
      ) : activeTab === 1 ? (
        <FlatList
          data={maktabs}
          keyExtractor={(item) => item.uid}
          renderItem={renderMaktabRow}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <Text style={styles.countText}>{maktabs.length} maktabs registered</Text>
          }
        />
      ) : (
        /* Announcement Tab */
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.announcementContainer}>
          <Text style={styles.announcementLabel}>📢  Announcement</Text>
          <Text style={styles.announcementHint}>
            This message will appear as a banner on the Home page for all users.
          </Text>

          {(announcementSaved || announcementImageUrl) ? (
            <TouchableOpacity style={styles.clearBtn} onPress={clearAnnouncement}>
              <Text style={styles.clearBtnText}>🗑  Delete Announcement</Text>
            </TouchableOpacity>
          ) : null}
          {(announcementSaved || announcementImageUrl) ? (
            <View style={styles.announcementPreview}>
              <Text style={styles.announcementPreviewLabel}>Current announcement:</Text>
              {announcementSaved ? <Text style={styles.announcementPreviewText}>{announcementSaved}</Text> : null}
              {announcementImageUrl ? (
                <Image source={{ uri: announcementImageUrl }} style={styles.announcementPreviewImage} resizeMode="contain" />
              ) : null}
            </View>
          ) : (
            <View style={[styles.announcementPreview, { backgroundColor: '#f9f9f9' }]}>
              <Text style={{ color: '#aaa', fontStyle: 'italic' }}>No active announcement.</Text>
            </View>
          )}

          <TextInput
            style={styles.announcementInput}
            placeholder="Type your announcement here..."
            value={announcement}
            onChangeText={setAnnouncement}
            multiline
            maxLength={300}
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{announcement.length}/300</Text>

          {/* Image picker */}
          <TouchableOpacity style={styles.imagePickerBtn} onPress={pickAnnouncementImage}>
            <Text style={styles.imagePickerBtnText}>🖼️  {announcementImageUri ? 'Change Image' : 'Add Image (optional)'}</Text>
          </TouchableOpacity>
          {announcementImageUri ? (
            <View style={{ marginBottom: 12 }}>
              <Image source={{ uri: announcementImageUri }} style={styles.announcementPreviewImage} resizeMode="contain" />
              <TouchableOpacity onPress={() => setAnnouncementImageUri(null)} style={styles.removeImageBtn}>
                <Text style={styles.removeImageText}>✕ Remove image</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.saveBtn, announcementSaving && { opacity: 0.6 }]}
            onPress={saveAnnouncement}
            disabled={announcementSaving}
          >
            {announcementSaving
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.saveBtnText}>💾  Save Announcement</Text>}
          </TouchableOpacity>

          {/* spacer so button isn't hidden behind bottom nav */}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
      </View>

      {/* Full-screen image preview modal */}
      <Modal visible={!!selectedUpload} transparent animationType="fade" onRequestClose={() => setSelectedUpload(null)}>
        <View style={styles.modal}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setSelectedUpload(null)}>
            <Text style={styles.modalCloseText}>✕ Close</Text>
          </TouchableOpacity>
          {selectedUpload && (
            <>
              <Text style={styles.modalMaktab}>{selectedUpload.maktabName}</Text>
              <Text style={styles.modalDate}>{formatDate(selectedUpload.createdAt?.toDate())}</Text>
              <Image
                source={{ uri: selectedUpload.imageUrl }}
                style={styles.modalImage}
                resizeMode="contain"
              />
              {selectedUpload.note ? <Text style={styles.modalNote}>{selectedUpload.note}</Text> : null}
            </>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const StatBox = ({ label, value, color }) => (
  <View style={[styles.statBox, { borderLeftColor: color }]}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const formatDate = (date) => {
  if (!date) return '';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f9', paddingTop: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#6c3483',
    paddingTop: 16, paddingBottom: 14, paddingHorizontal: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
  },
  headerTitle: { fontSize: 20, color: '#fff', fontWeight: 'bold' },
  headerSub: { fontSize: 12, color: '#d7bde2', marginTop: 2 },
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8,
  },
  logoutText: { color: '#fff', fontSize: 13 },

  statsRow: { flexDirection: 'row', margin: 12, gap: 8 },
  statBox: {
    flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 12,
    borderLeftWidth: 4, elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
  },
  statValue: { fontSize: 22, fontWeight: 'bold' },
  statLabel: { fontSize: 11, color: '#7f8c8d', marginTop: 2 },

  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e0e0e0' },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  activeTab: { borderBottomWidth: 3, borderBottomColor: '#6c3483' },
  tabText: { color: '#7f8c8d', fontSize: 13, fontWeight: '500' },
  activeTabText: { color: '#6c3483', fontWeight: '700' },

  filterBanner: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#f0e6fa', paddingHorizontal: 14, paddingVertical: 7,
    borderBottomWidth: 1, borderBottomColor: '#d7bde2',
  },
  filterText: { color: '#6c3483', fontSize: 13, fontWeight: '600' },
  filterClear: { color: '#e74c3c', fontSize: 13, fontWeight: '600' },

  searchBar: {
    margin: 12, marginBottom: 4, backgroundColor: '#fff', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 10, fontSize: 15,
    borderWidth: 1, borderColor: '#d5d8dc', elevation: 1,
  },
  countText: { paddingHorizontal: 14, paddingVertical: 4, color: '#7f8c8d', fontSize: 13 },
  list: { paddingHorizontal: 12, paddingBottom: 20 },

  card: {
    backgroundColor: '#fff', borderRadius: 12, marginBottom: 14,
    overflow: 'hidden', elevation: 3,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    borderWidth: 2, borderColor: 'transparent',
  },
  cardHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#f5eef8',
  },
  maktabLabel: { fontSize: 15, fontWeight: '700', color: '#6c3483' },
  dateLabel: { fontSize: 12, color: '#7f8c8d' },
  image: { width: '100%', height: 220 },
  note: { padding: 12, fontSize: 14, color: '#555' },
  deleteBtn: {
    margin: 10, marginTop: 4, backgroundColor: '#fdecea', borderRadius: 8,
    paddingVertical: 9, alignItems: 'center', borderWidth: 1, borderColor: '#f5c6c6',
  },
  deleteBtnText: { color: '#c0392b', fontWeight: '600', fontSize: 14 },
  cardSelected: { borderWidth: 2, borderColor: '#8e44ad' },
  checkbox: { marginRight: 8 },

  uploadToolbar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 4, marginBottom: 6,
  },
  toolbarBtn: {
    backgroundColor: '#8e44ad', borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  toolbarBtnDanger: { backgroundColor: '#c0392b' },
  toolbarBtnDisabled: { backgroundColor: '#bdc3c7' },
  toolbarBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  maktabRow: {
    backgroundColor: '#fff', borderRadius: 10, marginBottom: 10, padding: 14,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
  },
  maktabRowLeft: { flex: 1 },
  maktabRowName: { fontSize: 15, fontWeight: '600', color: '#2c3e50' },
  maktabRowEmail: { fontSize: 12, color: '#7f8c8d', marginTop: 2 },
  badge: {
    backgroundColor: '#eaf7ea', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4, marginLeft: 10,
  },
  badgeZero: { backgroundColor: '#fdecea' },
  badgeText: { color: '#27ae60', fontSize: 12, fontWeight: '600' },
  badgeZeroText: { color: '#c0392b' },

  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#999', fontSize: 16 },

  // Modal
  modal: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.92)',
    paddingTop: 50, paddingHorizontal: 16, paddingBottom: 30,
    alignItems: 'center',
  },
  modalClose: { alignSelf: 'flex-end', marginBottom: 10 },
  modalCloseText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  modalMaktab: { color: '#d7bde2', fontSize: 18, fontWeight: 'bold', marginBottom: 2 },
  modalDate: { color: '#aaa', fontSize: 13, marginBottom: 12 },
  modalImage: { width: '100%', flex: 1, borderRadius: 10 },
  modalNote: { color: '#ddd', marginTop: 12, fontSize: 14, textAlign: 'center' },

  // Announcement tab
  announcementContainer: { padding: 16, paddingBottom: 60 },
  announcementLabel: { fontSize: 18, fontWeight: 'bold', color: '#6c3483', marginBottom: 6 },
  announcementHint: { fontSize: 13, color: '#7f8c8d', marginBottom: 14, lineHeight: 18 },
  announcementPreview: {
    backgroundColor: '#fdf3ff', borderRadius: 10, padding: 14,
    borderLeftWidth: 4, borderLeftColor: '#8e44ad', marginBottom: 16,
  },
  announcementPreviewLabel: { fontSize: 12, color: '#8e44ad', fontWeight: '600', marginBottom: 4 },
  announcementPreviewText: { fontSize: 14, color: '#2c3e50', lineHeight: 20 },
  announcementInput: {
    backgroundColor: '#fff', borderRadius: 10, padding: 14,
    fontSize: 15, borderWidth: 1, borderColor: '#d5d8dc',
    minHeight: 120, marginBottom: 4,
  },
  charCount: { textAlign: 'right', color: '#aaa', fontSize: 12, marginBottom: 12 },
  saveBtn: {
    backgroundColor: '#6c3483', borderRadius: 10,
    paddingVertical: 14, alignItems: 'center', marginBottom: 10,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  clearBtn: {
    backgroundColor: '#fdecea', borderRadius: 10, borderWidth: 1,
    borderColor: '#f5c6c6', paddingVertical: 14, alignItems: 'center',
    marginTop: 12,
  },
  clearBtnText: { color: '#c0392b', fontWeight: '600', fontSize: 14 },
  imagePickerBtn: {
    backgroundColor: '#eaf2ff', borderRadius: 10, paddingVertical: 12,
    alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: '#aed6f1',
  },
  imagePickerBtnText: { color: '#1a5276', fontWeight: '600', fontSize: 14 },
  announcementPreviewImage: {
    width: '100%', height: 180, borderRadius: 8, marginTop: 8,
  },
  removeImageBtn: {
    marginTop: 6, alignSelf: 'flex-end', paddingHorizontal: 10,
    paddingVertical: 4, backgroundColor: '#fdecea', borderRadius: 6,
  },
  removeImageText: { color: '#c0392b', fontSize: 13, fontWeight: '600' },
});

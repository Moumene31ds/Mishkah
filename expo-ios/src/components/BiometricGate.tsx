import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { ShieldCheck } from 'lucide-react-native';
import { useMishkah } from '@/context/MishkahContext';

export function BiometricGate() {
  const { vaultLocked, unlockVault } = useMishkah();
  const [errorMsg, setErrorMsg] = useState('');

  const authenticate = async () => {
    setErrorMsg('');
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        unlockVault();
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'افتح خزنة مِشكاة بواسطة Face ID',
        cancelLabel: 'إلغاء',
        fallbackLabel: 'استخدام رمز القفل',
      });
      if (res.success) {
        unlockVault();
      } else {
        setErrorMsg('تعذر التحقق الحيوي — حاول مرة أخرى.');
      }
    } catch {
      setErrorMsg('حدث خطأ أثناء فتح Face ID.');
    }
  };

  useEffect(() => {
    if (vaultLocked) {
      void authenticate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultLocked]);

  if (!vaultLocked) return null;

  return (
    <View style={styles.overlay}>
      <ShieldCheck size={56} color="#fde68a" />
      <Text style={styles.title}>درع الخصوصية مفعّل</Text>
      <Text style={styles.sub}>سجلات العبادة والزكاة محمية ببصمة الوجه Face ID</Text>
      {errorMsg ? <Text style={styles.err}>{errorMsg}</Text> : null}
      <Pressable onPress={() => void authenticate()} style={styles.btn}>
        <Text style={styles.btnText}>فتح بواسطة Face ID</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    backgroundColor: '#05070e',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 14,
  },
  title: { color: '#fefce8', fontSize: 22, fontWeight: '800' },
  sub: { color: '#94a3b8', fontSize: 14, textAlign: 'center' },
  err: { color: '#fda4af', fontSize: 13 },
  btn: {
    marginTop: 12,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(253,230,138,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.45)',
  },
  btnText: { color: '#fde68a', fontSize: 15, fontWeight: '800' },
});

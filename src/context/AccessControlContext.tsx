import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { useDirectory } from './DirectoryContext';
import {
  fetchServerAccessStatus,
  hasEffectiveFeatureAccess,
  submitAccessRequest,
  watchMyAccessRequests,
  watchUserAccessGrants,
  type AccessRequest,
  type RestrictedFeatureKey
} from '../utils/accessControl';

interface AccessControlContextValue {
  grantedFeatures: RestrictedFeatureKey[];
  myRequests: AccessRequest[];
  isLoadingAccess: boolean;
  hasAccess: (featureKey: RestrictedFeatureKey) => boolean;
  getLatestRequestForFeature: (featureKey: RestrictedFeatureKey) => AccessRequest | null;
  requestFeatureAccess: (input: {
    featureKey: RestrictedFeatureKey;
    businessOrActivity: string;
    phone: string;
    reason: string;
  }) => Promise<{ success: boolean; error?: string }>;
}

const AccessControlContext = createContext<AccessControlContextValue | null>(null);

export const AccessControlProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isAdmin } = useDirectory();
  const [firestoreGrants, setFirestoreGrants] = useState<RestrictedFeatureKey[]>([]);
  const [serverGrants, setServerGrants] = useState<RestrictedFeatureKey[]>([]);
  const [myRequests, setMyRequests] = useState<AccessRequest[]>([]);
  const [isLoadingAccess, setIsLoadingAccess] = useState(false);

  useEffect(() => {
    const uid = currentUser?.uid;
    if (!uid) {
      setFirestoreGrants([]);
      setServerGrants([]);
      setMyRequests([]);
      setIsLoadingAccess(false);
      return;
    }

    setIsLoadingAccess(true);
    let active = true;

    const unsubGrants = watchUserAccessGrants(uid, (grant) => {
      if (!active) return;
      setFirestoreGrants(grant.grantedFeatures);
      setIsLoadingAccess(false);
    });

    const unsubRequests = watchMyAccessRequests(uid, (reqs) => {
      if (!active) return;
      setMyRequests(reqs);
    });

    // Authoritative server check when Node/Worker API is online
    fetchServerAccessStatus()
      .then((res) => {
        if (!active || !res) return;
        setServerGrants(res.grantedFeatures);
      })
      .catch(() => {});

    return () => {
      active = false;
      unsubGrants();
      unsubRequests();
    };
  }, [currentUser?.uid]);

  const grantedFeatures = useMemo<RestrictedFeatureKey[]>(() => {
    if (!currentUser?.uid) return [];
    return Array.from(new Set([...firestoreGrants, ...serverGrants]));
  }, [currentUser?.uid, firestoreGrants, serverGrants]);

  const hasAccess = useCallback(
    (featureKey: RestrictedFeatureKey) => hasEffectiveFeatureAccess(isAdmin, grantedFeatures, featureKey),
    [isAdmin, grantedFeatures]
  );

  const getLatestRequestForFeature = useCallback(
    (featureKey: RestrictedFeatureKey): AccessRequest | null => {
      return myRequests.find((r) => r.featureKey === featureKey) || null;
    },
    [myRequests]
  );

  const requestFeatureAccess = useCallback(
    async (input: {
      featureKey: RestrictedFeatureKey;
      businessOrActivity: string;
      phone: string;
      reason: string;
    }) => {
      if (!currentUser?.uid) {
        return { success: false, error: 'يجب تسجيل الدخول بحسابك أولاً لتقديم طلب الصلاحية.' };
      }
      const existingPending = myRequests.find(
        (r) => r.featureKey === input.featureKey && r.status === 'pending'
      );
      if (existingPending) {
        return { success: false, error: 'لديك بالفعل طلب قيد المراجعة لهذه الصلاحية. سنُشعرك فور مراجعته.' };
      }

      const res = await submitAccessRequest({
        userId: currentUser.uid,
        userEmail: currentUser.emailVerified ? (currentUser.email || '').trim().toLowerCase() : '',
        userName: currentUser.displayName || currentUser.email?.split('@')[0] || 'مستخدم شها ون',
        featureKey: input.featureKey,
        businessOrActivity: input.businessOrActivity,
        phone: input.phone,
        reason: input.reason
      });
      return { success: res.success, error: res.error };
    },
    [currentUser, myRequests]
  );

  const value = useMemo<AccessControlContextValue>(
    () => ({
      grantedFeatures,
      myRequests,
      isLoadingAccess,
      hasAccess,
      getLatestRequestForFeature,
      requestFeatureAccess
    }),
    [grantedFeatures, myRequests, isLoadingAccess, hasAccess, getLatestRequestForFeature, requestFeatureAccess]
  );

  return <AccessControlContext.Provider value={value}>{children}</AccessControlContext.Provider>;
};

export function useAccessControl(): AccessControlContextValue {
  const ctx = useContext(AccessControlContext);
  if (!ctx) {
    return {
      grantedFeatures: [],
      myRequests: [],
      isLoadingAccess: false,
      hasAccess: () => false,
      getLatestRequestForFeature: () => null,
      requestFeatureAccess: async () => ({ success: false, error: 'نظام الصلاحيات غير مهيأ' })
    };
  }
  return ctx;
}

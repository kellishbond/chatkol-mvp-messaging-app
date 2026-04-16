import React, { createContext, useContext, useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { auth, db } from '../config/firebase';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp, updateDoc, onSnapshot } from 'firebase/firestore';
import { Colors } from '../constants/Colors';

type UserProfile = {
  uid: string;
  email: string;
  displayName: string;
  avatarColor: string;
  status: string;
  lastActive?: any;
};

type AuthContextType = {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (authUser) => {
      setUser(authUser);
      setLoading(false);

      if (unsubscribeProfile) {
        unsubscribeProfile();
      }

      if (authUser) {
        const userRef = doc(db, 'users', authUser.uid);
        unsubscribeProfile = onSnapshot(userRef, (snapshot) => {
          setProfile(snapshot.exists() ? ({ uid: snapshot.id, ...(snapshot.data() as UserProfile) } as UserProfile) : null);
        });

        await updateDoc(userRef, {
          status: 'online',
          lastActive: serverTimestamp(),
        });
      } else {
        setProfile(null);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const signup = async (email: string, password: string, name: string) => {
    const { user: newUser } = await createUserWithEmailAndPassword(auth, email, password);
    const avatarColors = ['#00D8FF', '#4ECDC4', '#FFA07A', '#FF6B6B', '#A270FF', '#6BCB77', '#F9C74F'];
    const avatarColor = avatarColors[Math.floor(Math.random() * avatarColors.length)];

    await setDoc(doc(db, 'users', newUser.uid), {
      uid: newUser.uid,
      email,
      displayName: name,
      avatarColor,
      status: 'online',
      lastActive: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
  };

  const login = async (email: string, password: string) => {
    const credentials = await signInWithEmailAndPassword(auth, email, password);
    const userRef = doc(db, 'users', credentials.user.uid);
    await updateDoc(userRef, {
      status: 'online',
      lastActive: serverTimestamp(),
    });
  };

  const logout = async () => {
    if (user) {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        status: 'offline',
        lastActive: serverTimestamp(),
      });
    }
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, signup, logout }}>
      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
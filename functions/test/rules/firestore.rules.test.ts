import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import test, { after, before, beforeEach } from 'node:test';
import {
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

before(async () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), '../firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: 'genz-school-lms-demo',
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'owner-1'), {
      uid: 'owner-1',
      email: 'owner@genz.edu',
      role: 'owner',
      status: 'active',
      emailVerified: true,
    });
    await setDoc(doc(db, 'users', 'learner-1'), {
      uid: 'learner-1',
      email: 'learner1@genz.edu',
      role: 'learner',
      status: 'active',
      emailVerified: true,
    });
    await setDoc(doc(db, 'users', 'suspended-1'), {
      uid: 'suspended-1',
      email: 'suspended@genz.edu',
      role: 'learner',
      status: 'suspended',
      emailVerified: true,
    });
    await setDoc(doc(db, 'users', 'unverified-1'), {
      uid: 'unverified-1',
      email: 'unverified@genz.edu',
      role: 'learner',
      status: 'pending_verification',
      emailVerified: false,
    });
    await setDoc(doc(db, 'nodes', 'node-pub'), {
      id: 'node-pub',
      title: 'Intro to AI',
      status: 'published',
      visibility: 'all_members',
    });
    await setDoc(doc(db, 'nodes', 'node-draft'), {
      id: 'node-draft',
      title: 'Draft Secret Lesson',
      status: 'draft',
      visibility: 'all_members',
    });
    await setDoc(doc(db, 'privateSecrets', 'oauth'), {
      refreshToken: 'top-secret-token',
    });
    await setDoc(doc(db, 'auditLogs', 'log-1'), {
      id: 'log-1',
      action: 'test',
    });
  });
});

test('Unauthenticated users are denied everywhere (default-deny)', async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(unauth, 'nodes', 'node-pub')));
  await assertFails(getDoc(doc(unauth, 'users', 'learner-1')));
  await assertFails(getDoc(doc(unauth, 'privateSecrets', 'oauth')));
});

test('Unverified and suspended users are blocked from protected resources', async () => {
  const suspended = testEnv
    .authenticatedContext('suspended-1', { email_verified: true })
    .firestore();
  await assertFails(getDoc(doc(suspended, 'nodes', 'node-pub')));

  const unverified = testEnv
    .authenticatedContext('unverified-1', { email_verified: false })
    .firestore();
  await assertFails(getDoc(doc(unverified, 'nodes', 'node-pub')));
});

test('Learner can read published nodes, cannot read drafts, and cannot self-escalate role', async () => {
  const learner = testEnv
    .authenticatedContext('learner-1', { email_verified: true })
    .firestore();

  await assertSucceeds(getDoc(doc(learner, 'nodes', 'node-pub')));
  await assertFails(getDoc(doc(learner, 'nodes', 'node-draft')));
  await assertFails(getDoc(doc(learner, 'privateSecrets', 'oauth')));
  await assertFails(getDoc(doc(learner, 'auditLogs', 'log-1')));

  // Privilege escalation attempt blocked
  await assertFails(updateDoc(doc(learner, 'users', 'learner-1'), { role: 'owner' }));
  await assertFails(updateDoc(doc(learner, 'users', 'learner-1'), { status: 'suspended' }));

  // Safe self-profile update allowed
  await assertSucceeds(
    updateDoc(doc(learner, 'users', 'learner-1'), {
      displayName: 'Updated Learner',
      updatedAt: new Date().toISOString(),
    })
  );
});

test('Learners can only access and write their own progress and bookmarks', async () => {
  const learner = testEnv
    .authenticatedContext('learner-1', { email_verified: true })
    .firestore();

  await assertSucceeds(
    setDoc(doc(learner, 'progress', 'learner-1_node-pub'), {
      id: 'learner-1_node-pub',
      uid: 'learner-1',
      nodeId: 'node-pub',
      progressPercent: 50,
      completed: false,
    })
  );

  // Cannot write another user's progress
  await assertFails(
    setDoc(doc(learner, 'progress', 'owner-1_node-pub'), {
      id: 'owner-1_node-pub',
      uid: 'owner-1',
      nodeId: 'node-pub',
      progressPercent: 100,
      completed: true,
    })
  );
});

test('Owner can read auditLogs and drafts, but cannot write auditLogs directly from client', async () => {
  const owner = testEnv
    .authenticatedContext('owner-1', { email_verified: true })
    .firestore();

  await assertSucceeds(getDoc(doc(owner, 'nodes', 'node-draft')));
  await assertSucceeds(getDoc(doc(owner, 'auditLogs', 'log-1')));
  await assertFails(setDoc(doc(owner, 'auditLogs', 'fake-log'), { action: 'tamper' }));
  await assertFails(getDoc(doc(owner, 'privateSecrets', 'oauth')));
});

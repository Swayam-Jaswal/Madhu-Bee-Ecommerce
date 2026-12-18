import { describe, expect, it } from 'vitest';
import { User } from '../src/models/User.js';
import { client, createUser, loggedInClient, PASSWORD } from './helpers.js';

const address = (over = {}) => ({
  fullName: 'Ananya Sharma',
  phone: '98765 43210',
  line1: 'Flat 12B, Lotus Residency, Linking Road',
  line2: 'Bandra West',
  landmark: 'near Bandra Station',
  city: 'Mumbai',
  state: 'Maharashtra',
  pincode: '400050',
  ...over,
});

describe('profile', () => {
  it('needs a session', async () => {
    const res = await client().get('/api/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('reads and updates name and phone', async () => {
    const user = await createUser();
    const c = await loggedInClient(user);
    expect((await c.get('/api/me')).body.user.email).toBe(user.email);

    const res = await c
      .patch('/api/me')
      .send({
        name: '  Ananya S  ',
        phone: '+91 98765 43210',
        email: 'hacker@evil.com',
        role: 'admin',
      });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: 'Ananya S',
      phone: '9876543210',
      email: user.email,
      role: 'customer',
    });

    const bad = await c.patch('/api/me').send({ name: 'Ananya', phone: '12345' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.phone).toBe('Enter a valid 10-digit mobile number');

    const cleared = await c.patch('/api/me').send({ name: 'Ananya', phone: '' });
    expect(cleared.body.user.phone).toBeNull();
  });
});

describe('change password', () => {
  it('requires the current password and signs out other sessions', async () => {
    const user = await createUser();
    const other = await loggedInClient(user);
    const c = await loggedInClient(user);

    const wrong = await c
      .patch('/api/me/password')
      .send({ currentPassword: 'not it', newPassword: 'another password' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details).toHaveProperty('currentPassword');

    const ok = await c
      .patch('/api/me/password')
      .send({ currentPassword: PASSWORD, newPassword: 'another password' });
    expect(ok.status).toBe(200);
    expect((await c.get('/api/auth/me')).body.user.id).toBe(String(user._id)); // this session stays
    expect((await other.get('/api/auth/me')).body.user).toBeNull(); // others are signed out
  });

  it('lets a Google-only account set a password without a current one', async () => {
    const user = await createUser({ passwordHash: null, googleId: 'g-acct-1' });
    // Google-only users can't log in with a password, so open a session directly.
    const { logIn } = await import('../src/middleware/session.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp({
      apiRouters: (api) =>
        api.post('/_login', async (req, res) => {
          await logIn(req, user._id);
          res.end();
        }),
    });
    const agent = client(app);
    await agent.post('/api/_login');
    const res = await agent.patch('/api/me/password').send({ newPassword: 'first password ever' });
    expect(res.status).toBe(200);
    expect(res.body.user.hasPassword).toBe(true);
  });
});

describe('delete account', () => {
  it('anonymises the user, keeps the record and signs out everywhere', async () => {
    const user = await createUser({ phone: '9876543210', addresses: [] });
    const other = await loggedInClient(user);
    const c = await loggedInClient(user);
    await c.post('/api/me/addresses').send(address());

    expect(
      (await c.post('/api/me/delete').send({ confirm: 'delete', password: PASSWORD })).status,
    ).toBe(400);
    expect(
      (await c.post('/api/me/delete').send({ confirm: 'DELETE', password: 'wrong one' })).status,
    ).toBe(400);

    const res = await c.post('/api/me/delete').send({ confirm: 'DELETE', password: PASSWORD });
    expect(res.status).toBe(204);

    const saved = await User.findById(user._id).lean();
    expect(saved).toMatchObject({
      name: 'Deleted user',
      email: `deleted-${user._id}@deleted.invalid`,
      passwordHash: null,
      googleId: null,
      phone: null,
      addresses: [],
      isBlocked: true,
    });
    expect(saved.deletedAt).toBeInstanceOf(Date);
    expect((await c.get('/api/auth/me')).body.user).toBeNull();
    expect((await other.get('/api/auth/me')).body.user).toBeNull();

    // The email is free again for a new sign-up.
    const again = await client()
      .post('/api/auth/signup')
      .send({ name: 'Ananya Again', email: user.email });
    expect(again.status).toBe(201);
  });
});

describe('addresses', () => {
  it('adds, edits, defaults and deletes, max 5', async () => {
    const user = await createUser();
    const c = await loggedInClient(user);
    expect((await c.get('/api/me/addresses')).body).toEqual({ addresses: [] });

    const first = await c.post('/api/me/addresses').send(address());
    expect(first.status).toBe(201);
    expect(first.body.address).toMatchObject({
      phone: '9876543210',
      state: 'Maharashtra',
      stateCode: '27',
      isDefault: true,
    });

    const second = await c
      .post('/api/me/addresses')
      .send(
        address({ fullName: 'Maa', city: 'Shimla', state: 'Himachal Pradesh', pincode: '171001' }),
      );
    expect(second.body.address).toMatchObject({ stateCode: '02', isDefault: false });

    const made = await c.post(`/api/me/addresses/${second.body.address.id}/default`);
    expect(made.body.addresses.map((a) => a.isDefault)).toEqual([false, true]);

    const edited = await c
      .patch(`/api/me/addresses/${first.body.address.id}`)
      .send({ city: 'Pune' });
    expect(edited.body.address).toMatchObject({
      city: 'Pune',
      line2: 'Bandra West',
      landmark: 'near Bandra Station',
    });

    const del = await c.delete(`/api/me/addresses/${second.body.address.id}`);
    expect(del.body.addresses).toHaveLength(1);
    expect(del.body.addresses[0].isDefault).toBe(true); // the remaining one becomes the default

    for (let i = 0; i < 4; i++)
      await c.post('/api/me/addresses').send(address({ line1: `Line ${i}` }));
    const sixth = await c.post('/api/me/addresses').send(address());
    expect(sixth.status).toBe(400);
    expect(sixth.body.error.message).toBe('You can save up to 5 addresses.');
  });

  it('validates fields and ids', async () => {
    const c = await loggedInClient(await createUser());
    const bad = await c
      .post('/api/me/addresses')
      .send(address({ phone: '12345', pincode: '012345', state: 'Atlantis', line1: '' }));
    expect(bad.status).toBe(400);
    expect(bad.body.error.details).toMatchObject({
      phone: 'Enter a valid 10-digit mobile number',
      pincode: 'Enter a valid 6-digit pincode',
      state: 'Choose a state',
    });
    expect(bad.body.error.details).toHaveProperty('line1');
    expect((await c.patch('/api/me/addresses/not-an-id').send({ city: 'X' })).body.error.code).toBe(
      'INVALID_ID',
    );
  });

  it("can't touch another user's address", async () => {
    const owner = await loggedInClient(await createUser());
    const { body } = await owner.post('/api/me/addresses').send(address());
    const intruder = await loggedInClient(await createUser());
    const id = body.address.id;
    expect((await intruder.patch(`/api/me/addresses/${id}`).send({ city: 'Hacked' })).status).toBe(
      404,
    );
    expect((await intruder.delete(`/api/me/addresses/${id}`)).status).toBe(404);
    expect((await intruder.post(`/api/me/addresses/${id}/default`)).status).toBe(404);
    expect((await owner.get('/api/me/addresses')).body.addresses[0].city).toBe('Mumbai');
  });
});

import { toUserDto } from '../../models/User.js';
import { logOut } from '../../middleware/session.js';
import * as account from './service.js';

export async function getMe(req, res) {
  res.set('Cache-Control', 'no-store');
  res.json({ user: toUserDto(req.user) });
}

export async function patchMe(req, res) {
  const user = await account.updateProfile(req.user._id, req.valid.body);
  res.json({ user: toUserDto(user) });
}

export async function changePassword(req, res) {
  const user = await account.changePassword(req.user, req.valid.body, req.sessionID);
  res.json({ user: toUserDto(user) });
}

export async function deleteMe(req, res) {
  await account.deleteAccount(req.user, req.valid.body);
  await logOut(req, res);
  res.status(204).end();
}

export async function listAddresses(req, res) {
  res.set('Cache-Control', 'no-store');
  res.json({ addresses: await account.listAddresses(req.user._id) });
}

export async function addAddress(req, res) {
  res.status(201).json(await account.addAddress(req.user._id, req.valid.body));
}

export async function updateAddress(req, res) {
  res.json(await account.updateAddress(req.user._id, req.valid.params.id, req.valid.body));
}

export async function deleteAddress(req, res) {
  res.json(await account.deleteAddress(req.user._id, req.valid.params.id));
}

export async function setDefaultAddress(req, res) {
  res.json(await account.setDefaultAddress(req.user._id, req.valid.params.id));
}

const API_BASE_URL = 'http://localhost:3001';

export async function registerUser(formData) {
	const res = await fetch(`${API_BASE_URL}/api/users`, {
		method: 'POST',
		body: formData
	});
	if (!res.ok) throw await res.json();
	return res.json();
}

export async function listUsers() {
	const res = await fetch(`${API_BASE_URL}/api/users`);
	if (!res.ok) throw await res.json();
	return res.json();
}

export async function getUser(id) {
	const res = await fetch(`${API_BASE_URL}/api/users/${id}`);
	if (!res.ok) throw await res.json();
	return res.json();
}

export async function updateUser(id, formData) {
	const res = await fetch(`${API_BASE_URL}/api/users/${id}`, {
		method: 'PUT',
		body: formData
	});
	if (!res.ok) throw await res.json();
	return res.json();
}

export async function deleteUser(id) {
	const res = await fetch(`${API_BASE_URL}/api/users/${id}`, {
		method: 'DELETE'
	});
	if (!res.ok) throw await res.json();
	return res.json();
}

export async function placeOrder(payload) {
	const res = await fetch(`${API_BASE_URL}/api/orders`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});
	if (!res.ok) throw await res.json();
	return res.json();
}
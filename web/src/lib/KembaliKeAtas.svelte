<script lang="ts">
	// Tombol melayang untuk kembali ke awal halaman. Muncul setelah pembaca menggulir jauh dari atas.
	let tampil = $state(false);
	let tombol: HTMLButtonElement;

	// Muncul setelah jauh dari atas, dan di ponsel menyingkir bila tombol langkah cerita
	// sedang berada di sudut yang sama.
	function periksa() {
		const lebar = document.documentElement.clientWidth;
		const menutupi = [...document.querySelectorAll('.cerita .kendali')].some((k) => {
			const r = k.getBoundingClientRect();
			return r.height > 0 && r.right > lebar - 72 && r.bottom > innerHeight - 72 && r.top < innerHeight - 8;
		});
		tampil = scrollY > innerHeight * 1.2 && !menutupi;
	}

	$effect(periksa);

	// Guliran biasa, bukan gulirTanpaCerita: langkah yang terlewati harus tetap memperbarui grafiknya,
	// agar kartu dan grafik tidak berbeda saat pembaca turun lagi.
	function naik() {
		const pelan = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const judul = document.querySelector('h1');
		// Fokus ikut naik, supaya pengguna papan ketik tidak tertinggal di tombol yang menghilang.
		judul?.setAttribute('tabindex', '-1');
		judul?.focus({ preventScroll: true });
		tombol.blur();
		scrollTo({ top: 0, behavior: pelan ? 'auto' : 'smooth' });
	}
</script>

<svelte:window onscroll={periksa} onresize={periksa} />

<button
	type="button"
	bind:this={tombol}
	class:tampil
	onclick={naik}
	aria-label="Kembali ke atas"
	inert={!tampil}
>
	<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
		<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
	</svg>
</button>

<style>
	button {
		position: fixed;
		right: max(16px, env(safe-area-inset-right));
		bottom: max(16px, env(safe-area-inset-bottom));
		/* Di bawah kartu keterangan grafik (z-index 5). */
		z-index: 4;
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		padding: 0;
		border: 2px solid var(--latar);
		border-radius: 50%;
		background: var(--aksen);
		color: #fff;
		box-shadow: 0 2px 10px rgb(16 35 26 / 0.28);
		cursor: pointer;
		opacity: 0;
		transform: translateY(12px);
		pointer-events: none;
		transition:
			opacity 0.2s,
			transform 0.2s,
			background-color 0.15s;
	}

	button.tampil {
		opacity: 1;
		transform: none;
		pointer-events: auto;
	}

	button:hover {
		background: #0d5632;
	}
</style>

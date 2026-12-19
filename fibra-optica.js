(function () {
	const root = document.getElementById('fibra-optica');
	if (!root) return;

	const canvas = root.querySelector('canvas');
	const ctx = canvas.getContext('2d');
	const svg = root.querySelector('.stage svg');
	const labels = root.querySelector('.lbls');
	const width = 1000;
	const height = 800;
	const duration = 3.4;
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	function rng(seed) {
		return function () {
			seed |= 0;
			seed = seed + 0x6D2B79F5 | 0;
			let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
			value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
			return ((value ^ value >>> 14) >>> 0) / 4294967296;
		};
	}

	const random = rng(7);
	const path = [[-80, 740], [180, 700], [380, 560], [620, 380]];

	function bezier(t) {
		const inverse = 1 - t;
		const a = inverse * inverse * inverse;
		const b = 3 * inverse * inverse * t;
		const c = 3 * inverse * t * t;
		const d = t * t * t;
		return [
			a * path[0][0] + b * path[1][0] + c * path[2][0] + d * path[3][0],
			a * path[0][1] + b * path[1][1] + c * path[2][1] + d * path[3][1]
		];
	}

	function tangent(t) {
		const epsilon = 1e-3;
		const before = bezier(Math.max(0, t - epsilon));
		const after = bezier(Math.min(1, t + epsilon));
		const dx = after[0] - before[0];
		const dy = after[1] - before[1];
		const length = Math.hypot(dx, dy);
		return [dx / length, dy / length];
	}

	const end = .86;
	const tubeCount = 6;
	const bufferRadius = 22;
	const tubeRadius = 13;
	const twist = Math.PI * 2 * 1.2;
	const turns = 8;
	const tubeColors = [
		[47, 107, 255], [255, 138, 31], [47, 211, 122],
		[160, 102, 58], [143, 163, 181], [242, 244, 247]
	];

	function tubePosition(index, t) {
		const point = bezier(t);
		const direction = tangent(t);
		const offset = bufferRadius * Math.cos(index * Math.PI * 2 / tubeCount + twist * t);
		return [
			point[0] - direction[1] * offset,
			point[1] + direction[0] * offset
		];
	}

	const fibers = [];
	const fiberCount = tubeCount * turns;
	const spreads = [];
	for (let i = 0; i < fiberCount; i++) {
		spreads.push(-.60 + 1.05 * ((i + random() * .8) / (fiberCount - 1)));
	}
	for (let i = spreads.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[spreads[i], spreads[j]] = [spreads[j], spreads[i]];
	}

	for (let tube = 0; tube < tubeCount; tube++) {
		for (let strand = 0; strand < turns; strand++) {
			const index = tube * turns + strand;
			const offset = (random() - .5) * 12;
			const x = [];
			const y = [];

			for (let i = 0; i <= 110; i++) {
				const t = end * i / 110;
				const point = bezier(t);
				const direction = tangent(t);
				const distance = bufferRadius * Math.cos(tube * Math.PI * 2 / tubeCount + twist * t) + offset;
				x.push(point[0] - direction[1] * distance);
				y.push(point[1] + direction[0] * distance);
			}

			const fiberEnd = [x[x.length - 1], y[y.length - 1]];
			const direction = tangent(end);
			const angle = Math.atan2(direction[1], direction[0]) + spreads[index];
			const vector = [Math.cos(angle), Math.sin(angle)];
			const length = 150 + random() * 190;
			const curl = (random() - .5) * 60;
			const control1 = [
				fiberEnd[0] + direction[0] * length * .30,
				fiberEnd[1] + direction[1] * length * .30
			];
			const control2 = [
				fiberEnd[0] + vector[0] * length * .7 - vector[1] * curl,
				fiberEnd[1] + vector[1] * length * .7 + vector[0] * curl
			];
			const control3 = [
				fiberEnd[0] + vector[0] * length,
				fiberEnd[1] + vector[1] * length
			];

			for (let i = 1; i <= 70; i++) {
				const t = i / 70;
				const inverse = 1 - t;
				const a = inverse * inverse * inverse;
				const b = 3 * inverse * inverse * t;
				const c = 3 * inverse * t * t;
				const d = t * t * t;
				x.push(a * fiberEnd[0] + b * control1[0] + c * control2[0] + d * control3[0]);
				y.push(a * fiberEnd[1] + b * control1[1] + c * control2[1] + d * control3[1]);
			}

			const cumulative = [0];
			for (let i = 1; i < x.length; i++) {
				cumulative.push(cumulative[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]));
			}

			const color = tubeColors[tube];
			const lift = strand === 0 ? .35 : random() * .25;
			fibers.push({
				x, y, cumulative,
				total: cumulative[cumulative.length - 1],
				speed: 380 + random() * 180,
				offset: random(),
				color: color.map((component) => Math.round(component + (255 - component) * lift))
			});
		}
	}

	let normalizer = 0;
	for (let t = 0; t <= 1; t += .001) {
		normalizer = Math.max(normalizer, (1 - Math.exp(-t * 45)) * Math.exp(-t * 6.5));
	}

	function pointAt(fiber, distance) {
		let low = 0;
		let high = fiber.cumulative.length - 1;
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (fiber.cumulative[middle] < distance) low = middle;
			else high = middle;
		}
		const span = fiber.cumulative[high] - fiber.cumulative[low] || 1;
		const weight = (distance - fiber.cumulative[low]) / span;
		return [
			fiber.x[low] + (fiber.x[high] - fiber.x[low]) * weight,
			fiber.y[low] + (fiber.y[high] - fiber.y[low]) * weight
		];
	}

	const sprite = document.createElement('canvas');
	sprite.width = 64;
	sprite.height = 64;
	{
		const spriteContext = sprite.getContext('2d');
		const gradient = spriteContext.createRadialGradient(32, 32, 0, 32, 32, 32);
		gradient.addColorStop(0, 'rgba(255,255,255,1)');
		gradient.addColorStop(.22, 'rgba(190,255,215,.6)');
		gradient.addColorStop(1, 'rgba(53,255,138,0)');
		spriteContext.fillStyle = gradient;
		spriteContext.fillRect(0, 0, 64, 64);
	}

	let scale;
	let backgroundLayer;
	let glassLayer;
	let temporaryLayer;

	function makeCanvas() {
		const layer = document.createElement('canvas');
		layer.width = canvas.width;
		layer.height = canvas.height;
		return layer;
	}

	function lerp(start, finish, amount) {
		return start + (finish - start) * amount;
	}

	function gradientColor(top, middle, bottom, amount) {
		const colors = amount < .5
			? top.map((value, index) => lerp(value, middle[index], amount * 2))
			: middle.map((value, index) => lerp(value, bottom[index], (amount - .5) * 2));
		return colors;
	}

	function shade(top, middle, bottom, highlight, strength) {
		return (value) => {
			const amount = (value + 1) / 2;
			let color = gradientColor(top, middle, bottom, amount);
			const absolute = Math.abs(value);
			const rim = 1 - .35 * Math.pow(absolute, 4);
			const glow = Math.exp(-Math.pow((value - highlight) / .1, 2)) * strength;
			color = color.map((component) => Math.min(255, component * rim + 255 * glow));
			return `rgb(${color[0] | 0},${color[1] | 0},${color[2] | 0})`;
		};
	}

	function strips(context, start, finish, radius, colorAt) {
		const verticalBands = 44;
		const count = Math.max(8, Math.ceil((finish - start) * 90));
		const points = [];
		for (let i = 0; i <= count; i++) {
			const t = start + (finish - start) * i / count;
			const point = bezier(t);
			const direction = tangent(t);
			points.push([point[0], point[1], -direction[1], direction[0]]);
		}
		context.lineJoin = 'round';
		context.lineCap = 'butt';
		for (let band = 0; band < verticalBands; band++) {
			const value = -1 + 2 * (band + .5) / verticalBands;
			context.beginPath();
			points.forEach((point, index) => {
				const x = point[0] + point[2] * radius * value;
				const y = point[1] + point[3] * radius * value;
				if (index) context.lineTo(x, y);
				else context.moveTo(x, y);
			});
			context.strokeStyle = colorAt(value);
			context.lineWidth = 2 * radius / verticalBands * 1.5 + .6;
			context.stroke();
		}
	}

	function ribs(context, start, finish, radius, step, color) {
		context.strokeStyle = color;
		context.lineWidth = 1.3;
		for (let t = start; t < finish; t += step) {
			const point = bezier(t);
			const direction = tangent(t);
			const nx = -direction[1];
			const ny = direction[0];
			context.beginPath();
			context.moveTo(point[0] - nx * radius + direction[0] * radius * .25, point[1] - ny * radius + direction[1] * radius * .25);
			context.lineTo(point[0] + nx * radius - direction[0] * radius * .25, point[1] + ny * radius - direction[1] * radius * .25);
			context.stroke();
		}
	}

	function drawLayer(context, paint, alpha) {
		const temporaryContext = temporaryLayer.getContext('2d');
		temporaryContext.setTransform(1, 0, 0, 1, 0, 0);
		temporaryContext.clearRect(0, 0, temporaryLayer.width, temporaryLayer.height);
		temporaryContext.setTransform(scale, 0, 0, scale, 0, 0);
		paint(temporaryContext);
		context.save();
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.globalAlpha = alpha;
		context.drawImage(temporaryLayer, 0, 0);
		context.restore();
	}

	function cap(context, t, outerRadius, innerRadius, color, edge, thickness, center) {
		const point = center || bezier(t);
		const direction = tangent(t);
		const angle = Math.atan2(direction[1], direction[0]);
		context.beginPath();
		context.ellipse(point[0], point[1], outerRadius * thickness, outerRadius, angle, 0, Math.PI * 2);
		context.ellipse(point[0], point[1], innerRadius * thickness, innerRadius, angle, 0, Math.PI * 2);
		context.fillStyle = color;
		context.fill('evenodd');
		context.strokeStyle = edge;
		context.lineWidth = 1.2;
		context.stroke();
	}

	function paintTubes(context) {
		const count = 100;
		const start = .40;
		context.lineCap = 'round';
		for (let i = 0; i < count; i++) {
			const a = start + (end - start) * i / count;
			const b = start + (end - start) * (i + 1) / count;
			const middle = (a + b) / 2;
			const order = [0, 1, 2, 3, 4, 5].sort((first, second) =>
				Math.sin(first * Math.PI * 2 / tubeCount + twist * middle) -
				Math.sin(second * Math.PI * 2 / tubeCount + twist * middle)
			);
			const direction = tangent(middle);
			const nx = -direction[1];
			const ny = direction[0];
			order.forEach((index) => {
				const from = tubePosition(index, a);
				const to = tubePosition(index, b);
				const color = tubeColors[index];
				context.beginPath();
				context.moveTo(from[0], from[1]);
				context.lineTo(to[0], to[1]);
				context.strokeStyle = `rgb(${color[0] * .45 | 0},${color[1] * .45 | 0},${color[2] * .45 | 0})`;
				context.lineWidth = tubeRadius * 2;
				context.stroke();
				context.strokeStyle = `rgb(${color[0]},${color[1]},${color[2]})`;
				context.lineWidth = tubeRadius * 1.55;
				context.stroke();
				context.beginPath();
				context.moveTo(from[0] - nx * tubeRadius * .38, from[1] - ny * tubeRadius * .38);
				context.lineTo(to[0] - nx * tubeRadius * .38, to[1] - ny * tubeRadius * .38);
				context.strokeStyle = 'rgba(255,255,255,.55)';
				context.lineWidth = tubeRadius * .5;
				context.stroke();
			});
		}
	}

	function paintBackground(context) {
		const seeded = rng(3);
		for (let i = 0; i < 22; i++) {
			const x = seeded() * width;
			const y = seeded() * height;
			const radius = 10 + seeded() * 50;
			const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
			gradient.addColorStop(0, `rgba(53,255,138,${.03 + seeded() * .05})`);
			gradient.addColorStop(1, 'rgba(53,255,138,0)');
			context.fillStyle = gradient;
			context.beginPath();
			context.arc(x, y, radius, 0, 7);
			context.fill();
		}

		const glow = context.createRadialGradient(640, 320, 0, 640, 320, 380);
		glow.addColorStop(0, 'rgba(53,255,138,.14)');
		glow.addColorStop(1, 'rgba(53,255,138,0)');
		context.fillStyle = glow;
		context.fillRect(0, 0, width, height);
		context.lineCap = 'round';
		context.lineJoin = 'round';
		fibers.forEach((fiber) => {
			context.beginPath();
			fiber.x.forEach((x, index) => {
				if (index) context.lineTo(x, fiber.y[index]);
				else context.moveTo(x, fiber.y[index]);
			});
			context.strokeStyle = `rgba(${fiber.color[0]},${fiber.color[1]},${fiber.color[2]},.85)`;
			context.lineWidth = 1.5;
			context.stroke();
			context.strokeStyle = 'rgba(255,255,255,.28)';
			context.lineWidth = .55;
			context.stroke();
		});
	}

	function paintGlass(context) {
		drawLayer(context, paintTubes, .72);
		drawLayer(context, (target) => strips(target, 0, .72, 46, shade([250, 252, 255], [170, 190, 200], [90, 110, 120], -.45, .5)), .92);
		cap(context, .72, 46, 36, '#f4f8fa', 'rgba(120,140,150,.9)', .22);
		drawLayer(context, (target) => {
			strips(target, 0, .64, 54, shade([215, 225, 232], [120, 132, 142], [50, 58, 66], -.45, .6));
			ribs(target, .02, .64, 54, .011, 'rgba(0,0,0,.22)');
		}, .97);
		cap(context, .64, 54, 46, '#dbe3e9', 'rgba(70,80,90,.9)', .22);
		drawLayer(context, (target) => {
			strips(target, 0, .56, 62, shade([44, 96, 118], [12, 36, 54], [4, 14, 24], -.5, .5));
			ribs(target, .02, .56, 62, .02, 'rgba(0,0,0,.18)');
		}, .90);
		cap(context, .56, 62, 54, '#2a566b', 'rgba(120,200,220,.55)', .22);
		for (let index = 0; index < tubeCount; index++) {
			const color = tubeColors[index];
			cap(
				context, end, tubeRadius, tubeRadius * .5,
				`rgba(${Math.min(255, color[0] + 70)},${Math.min(255, color[1] + 70)},${Math.min(255, color[2] + 70)},.95)`,
				'rgba(0,0,0,.35)', .45, tubePosition(index, end)
			);
		}
	}

	function setup() {
		const bounds = canvas.getBoundingClientRect();
		const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
		canvas.width = Math.max(2, Math.round(bounds.width * pixelRatio));
		canvas.height = Math.max(2, Math.round(bounds.height * pixelRatio));
		scale = canvas.width / width;
		backgroundLayer = makeCanvas();
		glassLayer = makeCanvas();
		temporaryLayer = makeCanvas();
		const backgroundContext = backgroundLayer.getContext('2d');
		backgroundContext.setTransform(scale, 0, 0, scale, 0, 0);
		paintBackground(backgroundContext);
		const glassContext = glassLayer.getContext('2d');
		glassContext.setTransform(scale, 0, 0, scale, 0, 0);
		paintGlass(glassContext);
	}

	(function createLabels() {
		const normal = (t) => {
			const direction = tangent(t);
			return [-direction[1], direction[0]];
		};
		const anchor = (t, radius) => {
			const point = bezier(t);
			const direction = normal(t);
			return [point[0] + direction[0] * radius, point[1] + direction[1] * radius];
		};
		const fiber = fibers[30];
		const tip = pointAt(fiber, fiber.total * .9);
		const items = [
			{ text: 'Hilos de fibra', point: tip, x: 760, y: 95 },
			{ text: 'Buffer y cladding', point: anchor(.79, 18), x: 660, y: 515 },
			{ text: 'Mylar y capa aislante', point: anchor(.68, .62 * 46), x: 660, y: 585 },
			{ text: 'Armadura', point: anchor(.60, .62 * 54), x: 660, y: 655 },
			{ text: 'Recubrimiento', point: anchor(.46, .62 * 62), x: 660, y: 725 }
		];
		const namespace = 'http://www.w3.org/2000/svg';
		items.forEach((item) => {
			const line = document.createElementNS(namespace, 'line');
			line.setAttribute('x1', item.point[0]);
			line.setAttribute('y1', item.point[1]);
			line.setAttribute('x2', item.x);
			line.setAttribute('y2', item.y);
			line.setAttribute('stroke', 'rgba(255,255,255,.8)');
			line.setAttribute('stroke-width', '1.5');
			svg.appendChild(line);
			const dot = document.createElementNS(namespace, 'circle');
			dot.setAttribute('cx', item.point[0]);
			dot.setAttribute('cy', item.point[1]);
			dot.setAttribute('r', '5');
			dot.setAttribute('fill', '#35ff8a');
			dot.setAttribute('stroke', '#fff');
			dot.setAttribute('stroke-width', '1.5');
			svg.appendChild(dot);
			const label = document.createElement('div');
			label.className = 'lb';
			label.textContent = item.text;
			label.style.left = `${item.x / width * 100}%`;
			label.style.top = `${item.y / height * 100}%`;
			labels.appendChild(label);
		});
	})();

	const dustRandom = rng(21);
	const dust = [];
	for (let i = 0; i < 70; i++) {
		dust.push({
			x: dustRandom() * width,
			y: dustRandom() * height,
			vx: 6 + dustRandom() * 12,
			vy: -(3 + dustRandom() * 9),
			radius: 3 + dustRandom() * 6,
			phase: dustRandom() * 6.28,
			speed: 1 + dustRandom() * 2
		});
	}

	let running = false;
	const startTime = performance.now();
	let animationFrame = 0;
	const cableEnd = bezier(end);

	function draw(now) {
		const time = (now - startTime) / 1000;
		const elapsed = time / duration;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(backgroundLayer, 0, 0);
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		ctx.globalCompositeOperation = 'lighter';
		ctx.lineCap = 'round';

		fibers.forEach((fiber, fiberIndex) => {
			for (let i = 0; i < fiber.x.length - 1; i++) {
				const position = fiber.cumulative[i] / fiber.speed + fiber.offset - elapsed;
				const distance = Math.ceil(position) - position;
				let intensity = (1 - Math.exp(-distance * 45)) * Math.exp(-distance * 6.5) / normalizer;
				if (intensity < .05) continue;
				intensity = Math.min(1, intensity);
				const weight = Math.max(0, Math.min(1, intensity * 1.5 - .45));
				const red = 53 + 202 * weight | 0;
				const green = 255 - 12 * weight | 0;
				const blue = 138 + 76 * weight | 0;
				ctx.beginPath();
				ctx.moveTo(fiber.x[i], fiber.y[i]);
				ctx.lineTo(fiber.x[i + 1], fiber.y[i + 1]);
				ctx.strokeStyle = `rgba(${red},${green},${blue},${(.22 * intensity).toFixed(3)})`;
				ctx.lineWidth = 3 + 7 * intensity;
				ctx.stroke();
				ctx.strokeStyle = `rgba(${red},${green},${blue},${intensity.toFixed(3)})`;
				ctx.lineWidth = 1.2 + 2.2 * intensity;
				ctx.stroke();
			}

			const firstPulse = Math.ceil(.04 + fiber.offset - elapsed);
			for (let pulse = firstPulse; ; pulse++) {
				const distance = (pulse - .04 - fiber.offset + elapsed) * fiber.speed;
				if (distance > fiber.total) break;
				if (distance < 0) continue;
				const point = pointAt(fiber, distance);
				ctx.globalAlpha = .9;
				ctx.drawImage(sprite, point[0] - 13, point[1] - 13, 26, 26);
			}

			ctx.globalAlpha = 1;
			const endX = fiber.x[fiber.x.length - 1];
			const endY = fiber.y[fiber.y.length - 1];
			const flicker = .55 + .45 * Math.sin(time * 2.2 + fiberIndex * 1.7);
			const radius = 9 + 7 * flicker;
			ctx.globalAlpha = .55 * flicker + .15;
			ctx.drawImage(sprite, endX - radius, endY - radius, radius * 2, radius * 2);
		});

		const glow = .22 + .08 * Math.sin(time * 1.6);
		ctx.globalAlpha = glow;
		ctx.drawImage(sprite, cableEnd[0] - 170, cableEnd[1] - 170, 340, 340);
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = 'source-over';
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(glassLayer, 0, 0);
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		ctx.globalCompositeOperation = 'lighter';
		dust.forEach((particle) => {
			const x = ((particle.x + particle.vx * time) % width + width) % width;
			const y = ((particle.y + particle.vy * time) % height + height) % height;
			const twinkle = .25 + .75 * (.5 + .5 * Math.sin(time * particle.speed + particle.phase));
			ctx.globalAlpha = .55 * twinkle;
			ctx.drawImage(sprite, x - particle.radius, y - particle.radius, particle.radius * 2, particle.radius * 2);
		});
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = 'source-over';
	}

	function loop(now) {
		if (!running) return;
		draw(now);
		animationFrame = requestAnimationFrame(loop);
	}

	function start() {
		if (running || reducedMotion) return;
		running = true;
		animationFrame = requestAnimationFrame(loop);
	}

	function stop() {
		running = false;
		cancelAnimationFrame(animationFrame);
	}

	setup();
	draw(startTime + 1200);
	if ('ResizeObserver' in window) {
		new ResizeObserver(() => {
			setup();
			draw(performance.now());
		}).observe(canvas);
	}
	if ('IntersectionObserver' in window) {
		new IntersectionObserver((entries) => {
			if (entries[0].isIntersecting) start();
			else stop();
		}, { threshold: .05 }).observe(root);
	} else {
		start();
	}
})();

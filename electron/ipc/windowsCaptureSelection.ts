import { isWindowCaptureSource } from "../../src/shared/captureSourceKind";

export type WindowsCaptureSourceLike = {
	id?: string;
	display_id?: string;
	sourceType?: string;
};

export type WindowsCaptureDisplayBounds = {
	x: number;
	y: number;
	width: number;
	height: number;
};

export type WindowsCaptureDisplayLike = {
	id: number;
	bounds: WindowsCaptureDisplayBounds;
};

export type ResolvedWindowsCaptureDisplay = {
	displayId: number;
	bounds: WindowsCaptureDisplayBounds;
};

export function convertPhysicalBoundsToDip(
	bounds: WindowsCaptureDisplayBounds,
	convertPoint: (point: { x: number; y: number }) => { x: number; y: number },
): WindowsCaptureDisplayBounds {
	const topLeft = convertPoint({ x: bounds.x, y: bounds.y });
	const bottomRight = convertPoint({
		x: bounds.x + bounds.width,
		y: bounds.y + bounds.height,
	});

	return {
		x: topLeft.x,
		y: topLeft.y,
		width: Math.max(1, bottomRight.x - topLeft.x),
		height: Math.max(1, bottomRight.y - topLeft.y),
	};
}

export type ResolvedWindowsCaptureTarget =
	| {
			kind: "window";
			windowHandle: number;
	  }
	| {
			kind: "display";
			displayId: number;
			bounds: WindowsCaptureDisplayBounds;
	  }
	| {
			kind: "invalid-window";
	  };

function parseDesktopCapturerWindowHandle(sourceId?: string) {
	if (!sourceId) {
		return null;
	}

	const match = sourceId.match(/^window:(\d+)/);
	if (!match) {
		return null;
	}

	const handle = Number.parseInt(match[1], 10);
	return Number.isFinite(handle) && handle > 0 ? handle : null;
}

export function resolveWindowsCaptureDisplay(
	source: WindowsCaptureSourceLike | null | undefined,
	allDisplays: WindowsCaptureDisplayLike[],
	primaryDisplay: WindowsCaptureDisplayLike,
): ResolvedWindowsCaptureDisplay {
	const requestedDisplayId = Number(source?.display_id);
	const primaryDisplayId = Number(primaryDisplay.id);
	const requestedOrPrimaryDisplayId =
		Number.isFinite(requestedDisplayId) && requestedDisplayId > 0
			? requestedDisplayId
			: primaryDisplayId;

	const matchedDisplay =
		allDisplays.find((display) => String(display.id) === String(requestedOrPrimaryDisplayId)) ??
		primaryDisplay;

	return {
		displayId: requestedOrPrimaryDisplayId,
		bounds: matchedDisplay.bounds,
	};
}

export function resolveWindowsCaptureTarget(
	source: WindowsCaptureSourceLike | null | undefined,
	allDisplays: WindowsCaptureDisplayLike[],
	primaryDisplay: WindowsCaptureDisplayLike,
): ResolvedWindowsCaptureTarget {	if (isWindowCaptureSource(source)) {
		const windowHandle = parseDesktopCapturerWindowHandle(source?.id);
		if (windowHandle !== null) {
			return {
				kind: "window",
				windowHandle,
			};
		}

		return {
			kind: "invalid-window",
		};
	}

	const resolvedDisplay = resolveWindowsCaptureDisplay(source, allDisplays, primaryDisplay);
	return {
		kind: "display",
		...resolvedDisplay,
	};
}

export type WindowsCaptureRegionAnchor = {
	bounds: WindowsCaptureDisplayBounds;
	scaleFactor?: number;
};

/**
 * Converts the picker's area (display points, global coordinates) into the
 * physical-pixel rectangle WGC crops, measured from the display's top-left
 * corner. Returns null when the area cannot produce a usable crop.
 */
export function resolveWindowsCaptureRegion(
	area: WindowsCaptureDisplayBounds | null | undefined,
	display: WindowsCaptureRegionAnchor,
): WindowsCaptureDisplayBounds | null {
	if (!area) return null;

	const scale = display.scaleFactor && display.scaleFactor > 0 ? display.scaleFactor : 1;
	const displayWidth = Math.round(display.bounds.width * scale);
	const displayHeight = Math.round(display.bounds.height * scale);
	if (displayWidth < 2 || displayHeight < 2) return null;

	const left = Math.max(
		0,
		Math.min(Math.round((area.x - display.bounds.x) * scale), displayWidth - 2),
	);
	const top = Math.max(
		0,
		Math.min(Math.round((area.y - display.bounds.y) * scale), displayHeight - 2),
	);
	const width = Math.max(2, Math.min(Math.round(area.width * scale), displayWidth - left));
	const height = Math.max(2, Math.min(Math.round(area.height * scale), displayHeight - top));

	return { x: left, y: top, width, height };
}

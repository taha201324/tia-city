//! Batch helpers for TIA CITY simulation, compiled to WebAssembly.
//! Data crosses the JS/WASM boundary once per call as flat f32/u8 buffers.

use std::alloc::{alloc as raw_alloc, dealloc as raw_dealloc, Layout};

#[no_mangle]
pub extern "C" fn tia_alloc(bytes: usize) -> *mut u8 {
    unsafe { raw_alloc(Layout::from_size_align(bytes.max(1), 8).unwrap()) }
}

#[no_mangle]
pub unsafe extern "C" fn tia_free(ptr: *mut u8, bytes: usize) {
    raw_dealloc(ptr, Layout::from_size_align(bytes.max(1), 8).unwrap());
}

/// `xz` holds `count` interleaved (x, z) pairs. Writes 1 to `out[i]` when entity i is within
/// `radius` of (cx, cz), else 0. Returns the number of visible entities.
#[no_mangle]
pub unsafe extern "C" fn tia_within_radius(xz: *const f32, count: usize, cx: f32, cz: f32, radius: f32, out: *mut u8) -> u32 {
    let points = std::slice::from_raw_parts(xz, count * 2);
    let flags = std::slice::from_raw_parts_mut(out, count);
    let r2 = radius * radius;
    let mut visible = 0u32;
    for i in 0..count {
        let dx = points[i * 2] - cx;
        let dz = points[i * 2 + 1] - cz;
        let inside = (dx * dx + dz * dz < r2) as u8;
        flags[i] = inside;
        visible += inside as u32;
    }
    visible
}

/// Level-of-detail selection: writes 0 (near), 1 (mid), 2 (far) or 3 (culled) per entity.
#[no_mangle]
pub unsafe extern "C" fn tia_lod_bands(xz: *const f32, count: usize, cx: f32, cz: f32, near: f32, mid: f32, far: f32, out: *mut u8) {
    let points = std::slice::from_raw_parts(xz, count * 2);
    let bands = std::slice::from_raw_parts_mut(out, count);
    let (n2, m2, f2) = (near * near, mid * mid, far * far);
    for i in 0..count {
        let dx = points[i * 2] - cx;
        let dz = points[i * 2 + 1] - cz;
        let d2 = dx * dx + dz * dz;
        bands[i] = if d2 < n2 { 0 } else if d2 < m2 { 1 } else if d2 < f2 { 2 } else { 3 };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn radius_flags_and_count() {
        let pts = [0.0f32, 0.0, 10.0, 0.0, 30.0, 40.0];
        let mut out = [9u8; 3];
        let n = unsafe { tia_within_radius(pts.as_ptr(), 3, 0.0, 0.0, 20.0, out.as_mut_ptr()) };
        assert_eq!(out, [1, 1, 0]);
        assert_eq!(n, 2);
    }

    #[test]
    fn lod_bands() {
        let pts = [1.0f32, 0.0, 30.0, 0.0, 80.0, 0.0, 200.0, 0.0];
        let mut out = [0u8; 4];
        unsafe { tia_lod_bands(pts.as_ptr(), 4, 0.0, 0.0, 10.0, 50.0, 100.0, out.as_mut_ptr()) };
        assert_eq!(out, [0, 1, 2, 3]);
    }
}

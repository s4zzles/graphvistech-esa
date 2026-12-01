let app = ( function() {

	let gl;

	// The shader program object is also used to
	// store attribute and uniform locations.
	let prog;
	let progNormal;
	let progZBuffer;
	let progFog;

	let shaderSwitch = 0;

	// create sceneMatrix for scene rotation
	let sceneRotation = 0;
	let sceneMatrix = mat4.create();

	// Array of model objects.
	let models = [];

	let camera = {
		// Initial position of the camera.
		eye : [0, 1, 4],
		// Point to look at.
		center : [0, 0.25, 0],
		// Roll and pitch of the camera.
		up : [0, 1, 0],

		// initial camera position
		x: 0,
    	y: 0.3,
    	z: 1.4,
		// Opening angle given in radian.
		// radian = degree*2*PI/360.
		fovy : 40.0 * Math.PI / 180,
		// Camera near plane dimensions:
		// value for left right top bottom in projection.
		lrtb : 2.0,
		// View matrix.
		vMatrix : mat4.create(),
		// Projection matrix.
		pMatrix : mat4.create(),
		// Projection types: ortho, perspective, frustum.
		projectionType : "perspective",
		// Angle to Z-Axis for camera when orbiting the center
		// given in radian.
		zAngle : 0.25,
		// Distance in XZ-Plane from center when orbiting.
		distance : 1.5,
		height : 0.5,

		near: 0.1,
		far: 3.
	};

	function start() {
		init();
		render();
	}

	function init() {
		initWebGL();
		initShaderProgram();
		initUniforms();
		initModels();
		initEventHandler();
		initPipeline();
	}

	function initWebGL() {
		// Get canvas and WebGL context.
		canvas = document.getElementById('canvas');
		gl = canvas.getContext('experimental-webgl');
		gl.viewportWidth = canvas.width;
		gl.viewportHeight = canvas.height;
	}

	/**
	 * Init pipeline parameters that will not change again.
	 * If projection or viewport change, their setup must
	 * be in render function.
	 */
	function initPipeline() {
		gl.clearColor(0.6, 0.6, 0.7, 1.0);

		// Backface culling.
		gl.frontFace(gl.CCW);
		gl.enable(gl.CULL_FACE);
		gl.cullFace(gl.BACK);

		// Depth(Z)-Buffer.
		gl.enable(gl.DEPTH_TEST);

		// Polygon offset of rastered Fragments.
		gl.enable(gl.POLYGON_OFFSET_FILL);
		gl.polygonOffset(0.5, 0);

		// Set viewport.
		gl.viewport(0, 0, gl.viewportWidth, gl.viewportHeight);

		// Init camera.
		// Set projection aspect ratio.
		camera.aspect = gl.viewportWidth / gl.viewportHeight;
	}

	function initShaderProgram() {

		// Vertex shader
		let vs = initShader(gl.VERTEX_SHADER, "vertexshader");

		// Fragment shaders
		let fsNormal = initShader(gl.FRAGMENT_SHADER, "fragmentshader-normal");
		let fsZBuffer = initShader(gl.FRAGMENT_SHADER, "fragmentshader-zbuffer");
		let fsFog = initShader(gl.FRAGMENT_SHADER, "fragmentshader-fog");

		// Create programs
		progNormal = createProgram(vs, fsNormal);
		progZBuffer = createProgram(vs, fsZBuffer);
		progFog = createProgram(vs, fsFog);

		// Set initial program
		prog = progZBuffer;
		gl.useProgram(prog);
	}

	function createProgram(vs, fs) {

		let program = gl.createProgram();

		gl.attachShader(program, vs);
		gl.attachShader(program, fs);

		gl.bindAttribLocation(program, 0, "aPosition");

		gl.linkProgram(program);

		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			console.log(gl.getProgramInfoLog(program));
			return null;
		}

		return program;
	}

	/**
	 * Create and init shader from source.
	 * 
	 * @parameter shaderType: openGL shader type.
	 * @parameter SourceTagId: Id of HTML Tag with shader source.
	 * @returns shader object.
	 */
	function initShader(shaderType, SourceTagId) {
		let shader = gl.createShader(shaderType);
		let shaderSource = document.getElementById(SourceTagId).text;
		gl.shaderSource(shader, shaderSource);
		gl.compileShader(shader);
		if(!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			console.log(SourceTagId+": "+gl.getShaderInfoLog(shader));
			return null;
		}
		return shader;
	}

	function initUniforms() {
		// Projection Matrix.
		prog.pMatrixUniform = gl.getUniformLocation(prog, "uPMatrix");

		// Model-View-Matrix.
		prog.mvMatrixUniform = gl.getUniformLocation(prog, "uMVMatrix");

		// Normal-Matrix
		prog.nMatrixUniform = gl.getUniformLocation(prog, "uNMatrix");

		// clip uniforms
		prog.nearUniform = gl.getUniformLocation(prog, "uNear");
		prog.farUniform = gl.getUniformLocation(prog, "uFar");

	}

	function initModels() {
		createModel("ground", "fill", [0, -0.25, 0], [0, 0, 0], [1, 1, 1], [1.5]);

		createModel("cylinder", "fill", [0.45, 0, 0], [0, 0, 0], [1, 1, 1], [0.08, 0.3]);
		createModel("cone", "fill", [0.45, 0.2, 0], [0, 0, 0], [1, 1, 1], [0.2, 0.3]);
		createModel("cone", "fill", [0.45, 0.35, 0], [0, 0, 0], [1, 1, 1], [0.15, 0.25]);

		createModel("cylinder", "fill", [-0.5, 0, -0.2], [0, 0, 0.], [1, 1, 1], [0.085, 0.3]);
		createModel("cone", "fill", [-0.5, 0.2, -0.2], [0.05, 0, 0.05], [1, 1, 1], [0.22, 0.3]);
		createModel("cone", "fill", [-0.5, 0.38, -0.2], [0.05, 0, 0], [1, 1, 1], [0.16, 0.25]);

		createModel("cylinder", "fill", [0.1, 0, -0.4], [0, 0, 0], [1, 1, 1], [0.07, 0.3]);
		createModel("cone", "fill", [0.1, 0.2, -0.4], [0.03, 0, 0], [1, 1, 1], [0.2, 0.3]);
		createModel("cone", "fill", [0.1, 0.37, -0.4], [0, 0, 0.02], [1, 1, 1], [0.15, 0.25]);

		createModel("cylinder", "fill", [-0.3, 0, 0.4], [0, 0, 0], [1, 1, 1], [0.07, 0.3]);
		createModel("cone", "fill", [-0.3, 0.2, 0.4], [0.03, 0, 0], [1, 1, 1], [0.2, 0.3]);
		createModel("cone", "fill", [-0.3, 0.37, 0.4], [0, 0, 0.02], [1, 1, 1], [0.15, 0.25]);

		createModel("sphere", "fill", [-0.1, 0.05, 0], [0, 1, 0], [1.2, 1, 0.9], [0.12]);
		createModel("sphere", "fill", [0.1, 0.04, 0], [0.1, -0.5, 0], [1.1, 1, 0.8], [0.12]);
		createModel("sphere", "fill", [0, 0.02, 0.1], [0.1, -1, 0.1], [1, 1, 0.7], [0.12]);

		createModel("torus", "fill", [0, 0.28, 0.05], [0, 0, 0], [0.15, 0.15, 0.15], [0.9, 0.35]);

		

	}

	/**
	 * Create model object, fill it and push it in models array.
	 * 
	 * @parameter geometryname: string with name of geometry.
	 * @parameter fillstyle: wireframe, fill, fillwireframe.
	 */
    function createModel(geometryname, fillstyle, translate, rotate, scale, varArray) {
		let model = {};
		model.fillstyle = fillstyle;
		model.geometryname = geometryname;
		initDataAndBuffers(model, geometryname, varArray);
		initTransformations(model, translate, rotate, scale);


		models.push(model);
	}

	function initTransformations(model, translate, rotate, scale) {
		// Store transformation vectors.
		model.translate = translate;
		model.rotate = rotate;
		model.scale = scale;
		model.orbitAngle = 0;

		// Create and initialize Model-Matrix.
		model.mMatrix = mat4.create();

		// Create and initialize Model-View-Matrix.
		model.mvMatrix = mat4.create();

		// Create and initialize Normal-Matrix.
		model.nMatrix = mat3.create();
	}

	function switchShader(newProgram) {

		prog = newProgram;

		gl.useProgram(prog);

		initUniforms();
		initAttributes();

		render();
	}

	function initAttributes() {

		prog.positionAttrib = gl.getAttribLocation(prog, 'aPosition');
		prog.normalAttrib = gl.getAttribLocation(prog, 'aNormal');
		prog.colorAttrib = gl.getAttribLocation(prog, 'aColor');

	}


	/**
	 * Init data and buffers for model object.
	 * 
	 * @parameter model: a model object to augment with data.
	 * @parameter geometryname: string with name of geometry.
	 */
	function initDataAndBuffers(model, geometryname, varArray) {
		// Provide model object with vertex data arrays.
		// Fill data arrays for Vertex-Positions, Normals, Index data:
		// vertices, normals, indicesLines, indicesTris;
		// Pointer this refers to the window.
		this[geometryname]['createVertexData'].apply(model, varArray);
		

		// Setup position vertex buffer object.
		model.vbo = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, model.vbo);
		gl.bufferData(gl.ARRAY_BUFFER, model.vertices, gl.STATIC_DRAW);

		// Bind vertex buffer to attribute variables
		prog.positionAttrib = gl.getAttribLocation(prog, 'aPosition');
		gl.enableVertexAttribArray(prog.positionAttrib);

		// commented out because normals arent used in the shader
		prog.normalAttrib = gl.getAttribLocation(prog, 'aNormal');
		gl.enableVertexAttribArray(prog.normalAttrib);

		prog.colorAttrib = gl.getAttribLocation(prog, 'aColor');
		gl.enableVertexAttribArray(prog.colorAttrib);

		// Setup lines index buffer object.
		model.iboLines = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.iboLines);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.indicesLines,
			gl.STATIC_DRAW);
		model.iboLines.numberOfElements = model.indicesLines.length;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

		// Setup triangle index buffer object.
		model.iboTris = gl.createBuffer();
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.iboTris);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.indicesTris,
			gl.STATIC_DRAW);
		model.iboTris.numberOfElements = model.indicesTris.length;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
	}

	function initEventHandler() {

		window.onkeydown = function(event) {
			let sign = event.shiftKey ? -1 : 1;
			let camStepDist = 0.05;

			// Change projection of scene.
			switch(event.code) {
				case('KeyW'):
					camera.y +=  camStepDist;
					break;
				case('KeyS'):
					camera.y -=  camStepDist;
					break;
				case('KeyA'):
					camera.x -=  camStepDist;
					break;
				case('KeyD'):
					camera.x +=  camStepDist;
					break;
				case('ArrowRight'):
					sceneRotation += Math.PI / 90;
					break;
				case('ArrowLeft'):
					sceneRotation -= Math.PI / 90;
					break;
				case('KeyN'):
					camera.z -= camStepDist * sign;
					break;
				case('ArrowUp'):
					event.preventDefault();
					camera.height += 0.1;
					break;
				case('ArrowDown'):
					event.preventDefault();
					camera.height -= 0.1;
					break;
				case('KeyF'):
					shaderSwitch++;
					shaderSwitch %= 3;
					switch(shaderSwitch) {
						case 0:
							switchShader(progZBuffer);
							break;
						case 1:
							switchShader(progNormal);
							break;
						case 2:
							switchShader(progFog);
							break;
					}
					break;
			}

			// Render the scene again on any key pressed.
			render();
		};
	}

	function rotateBody(model, degree, sign) {
		let rotY = model.rotate[1];
		let deltaRot = (Math.PI * 2 / 360) * degree  * sign;
		rotY = (rotY + deltaRot) % (Math.PI * 2);
		model.rotate[1] = rotY;
	}

	function orbitBody(model, center, radius, offset, degree, sign) {
		let orbitAngle = model.orbitAngle;
		let delta = (Math.PI * 2 / 360) * degree * sign;
		orbitAngle = (orbitAngle + delta) % (Math.PI * 2);


		// orbit on XZ plane in local space
		model.translate = [
			radius * Math.cos(orbitAngle + offset), 
			0, 
			radius * Math.sin(orbitAngle + offset)
		];

		// add center array to translate
		model.translate = model.translate.map((value, i) => value + center[i]);

		model.orbitAngle = orbitAngle;
	}


	/**
	 * Run the rendering pipeline.
	 */
	function render() {
		// Clear framebuffer and depth-/z-buffer.
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		setProjection();

		sceneMatrix = mat4.create();
		mat4.rotateY(sceneMatrix, sceneMatrix, sceneRotation);

		camera.vMatrix = calculateCameraPos();

		// Loop over models.
		for(let i = 0; i < models.length; i++) {
			
			// Update modelview for model.
			updateTransformations(models[i]);

			// Set uniforms for model.
			gl.uniformMatrix4fv(prog.mvMatrixUniform, false,
				models[i].mvMatrix);

			gl.uniformMatrix3fv(prog.nMatrixUniform, false,
                models[i].nMatrix);

			gl.uniform1f(prog.nearUniform, camera.near);
			gl.uniform1f(prog.farUniform, camera.far);
			
			draw(models[i]);
		}
	}

	function calculateCameraPos() {
    let out = mat4.create();
    let eye = [camera.x, camera.y, camera.z];

    out = mat4.lookAt(out, eye, [camera.x, camera.y, camera.z - 1], camera.up);

    return out;
}

	function setProjection() {
		// Set projection Matrix.
		switch(camera.projectionType) {
			case("ortho"):
				var v = camera.lrtb;
				mat4.ortho(camera.pMatrix, -v, v, -v, v, -10, 10);
				break;
			case("perspective"):
				mat4.perspective(camera.pMatrix, camera.fovy, 1, camera.near, camera.far);
				break;
		}
		// Set projection uniform.
		gl.uniformMatrix4fv(prog.pMatrixUniform, false, camera.pMatrix);
	}

	/**
	 * Update model-view matrix for model.
	 */
	function updateTransformations(model) {
	
		// Use shortcut variables.
		var mMatrix = model.mMatrix;
		var mvMatrix = model.mvMatrix;
		let nMatrix = model.nMatrix;

		// Reset matrices to identity.         
        mat4.identity(mMatrix);
        mat4.identity(mvMatrix);

		// Translate.
        mat4.translate(mMatrix, mMatrix, model.translate);

		// Rotate
		mat4.rotateZ(mMatrix, mMatrix, model.rotate[2]);
		mat4.rotateY(mMatrix, mMatrix, model.rotate[1]);
		mat4.rotateX(mMatrix, mMatrix, model.rotate[0]);

		// Scale
        mat4.scale(mMatrix, mMatrix, model.scale);

		// apply global scene rotation
		mat4.multiply(mvMatrix, camera.vMatrix, sceneMatrix);

		// apply individual model transforms
		mat4.multiply(mvMatrix, mvMatrix, mMatrix);

		// Calculate normal matrix from model-view matrix.
        mat3.normalFromMat4(nMatrix, mvMatrix);
				
	}

	function draw(model) {
		// Setup position VBO.
		gl.bindBuffer(gl.ARRAY_BUFFER, model.vbo);
		gl.vertexAttribPointer(prog.positionAttrib,3,gl.FLOAT,false,40,0);
		gl.vertexAttribPointer(prog.normalAttrib,3,gl.FLOAT,false,40,12);
		gl.vertexAttribPointer(prog.colorAttrib,4,gl.FLOAT,false,40,24);

		// Setup rendering tris.
		let fill = (model.fillstyle.search(/fill/) != -1);
		if(fill) {
			gl.enableVertexAttribArray(prog.colorAttrib);
			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.iboTris);
			gl.drawElements(gl.TRIANGLES, model.iboTris.numberOfElements,
				gl.UNSIGNED_SHORT, 0);
		}

		// Setup rendering lines.
		let wireframe = (model.fillstyle.search(/wireframe/) != -1);
		if(wireframe) {
			gl.disableVertexAttribArray(prog.colorAttrib);
			gl.vertexAttrib4f(prog.colorAttrib, 0.6,1,0.6,1);
			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.iboLines);
			gl.drawElements(gl.LINES, model.iboLines.numberOfElements,
				gl.UNSIGNED_SHORT, 0);
		}
	}

	// App interface.
	return {
		start : start
	}

}());

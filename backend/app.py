from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import traceback
import io
import xlsxwriter
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet

from generate_schema import generate_schema
from solver import solve_timetable

app = Flask(__name__)
CORS(app)

LAST_TIMETABLE = None
LAST_SCHEMA = None
USER_CONFIG = {}


@app.route('/')
def index():
    return jsonify({"status": "server running"})


@app.route('/api/generate', methods=['POST'])
def generate_timetable():
    global LAST_TIMETABLE, LAST_SCHEMA, USER_CONFIG
    try:
        print("=== DEBUGGING: Starting timetable generation ===")
        input_data = request.json
        print(f"Received data keys: {list(input_data.keys())}")

        # Required fields check
        required_fields = ['university', 'department', 'subjects', 'faculty', 'rooms', 'divisions']
        for field in required_fields:
            if field not in input_data or not input_data[field]:
                print(f"ERROR: Missing field {field}")
                return jsonify({"status": "error", "message": f"Missing required field: {field}"}), 400

        # Extract user input
        university = input_data['university'].strip()
        department = input_data['department'].strip()
        subjects = input_data['subjects']
        faculty = input_data['faculty']
        rooms = input_data['rooms']
        divisions = input_data['divisions']
        mentor_batches = input_data.get('mentor_batches', [])

        print(f"Processing {len(subjects)} subjects, {len(faculty)} faculty, {len(rooms)} rooms, {len(divisions)} divisions")

        # Optional user config
        USER_CONFIG = {
            "weekdays": input_data.get("weekdays", ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]),
            "time_slots": input_data.get("time_slots", [
                "08:50 TO 09:40", "09:40 TO 10:30", "10:30 TO 11:20",
                "11:20 TO 12:10", "12:10 TO 01:00", "01:00 TO 01:40",
                "01:40 TO 02:30", "02:30 TO 03:20", "03:20 TO 04:10"
            ]),
            "lunch_slot_index": input_data.get("lunch_slot_index", 4),
            "academic_year": input_data.get("academic_year", "2025-26"),
            "term": input_data.get("term", "Odd"),
            "institute": input_data.get("institute", "Your Institute Name"),
            "location": input_data.get("location", "Your City, State")
        }

        # Generate schema from user input
        print("=== DEBUGGING: Generating schema ===")
        try:
            schema = generate_schema(university, department, divisions, subjects, faculty, rooms, mentor_batches)
            LAST_SCHEMA = schema
            print(f"Schema generated successfully. Subjects count: {len(schema['subjects'])}")
            print(f"Schema divisions: {[d['name'] for d in schema['divisions']]}")
            
            # Debug: Print first few subjects
            for i, subj in enumerate(schema['subjects'][:3]):
                print(f"Subject {i}: {subj['code']} - {subj['type']} - Faculty: {subj['faculty']}")
                
        except Exception as schema_error:
            print(f"SCHEMA ERROR: {str(schema_error)}")
            print(traceback.format_exc())
            return jsonify({"status": "error", "message": f"Schema generation failed: {str(schema_error)}"}), 500

        fixed_positions = {}  # No fixed slots for now

        # Solve timetable
        print("=== DEBUGGING: Calling solver ===")
        try:
            timetable_grids = solve_timetable(schema, fixed_positions=fixed_positions)
            print(f"Solver returned: {type(timetable_grids)}")
            
            if timetable_grids is None:
                print("ERROR: Solver returned None")
                return jsonify({"status": "error", "message": "No valid timetable found. This might be due to:\n1. Too many constraints\n2. Insufficient rooms or time slots\n3. Faculty overallocation\n\nTry reducing subject frequencies or adding more faculty/rooms."}), 500

            # Check if we got valid data
            if not isinstance(timetable_grids, dict):
                print(f"ERROR: Expected dict, got {type(timetable_grids)}")
                return jsonify({"status": "error", "message": "Invalid solver output format"}), 500
                
            print(f"Solver returned divisions: {list(timetable_grids.keys())}")
            
        except Exception as solver_error:
            print(f"SOLVER ERROR: {str(solver_error)}")
            print(traceback.format_exc())
            return jsonify({"status": "error", "message": f"Solver failed: {str(solver_error)}"}), 500

        # Process solver output
        print("=== DEBUGGING: Processing solver output ===")
        try:
            divisions_data = {}
            for div_name, div_data in timetable_grids.items():
                print(f"Processing division {div_name}")
                divisions_data[div_name] = {"batches": {}}
                
                # div_data should have a "batches" key
                if "batches" not in div_data:
                    print(f"WARNING: No batches key in division {div_name}")
                    continue
                    
                actual_batches = div_data["batches"]
                print(f"Found {len(actual_batches)} batches in {div_name}")
                
                for batch_name, batch_schedule in actual_batches.items():
                    print(f"Processing batch {batch_name} with {len(batch_schedule) if isinstance(batch_schedule, dict) else 'invalid'} days")
                    divisions_data[div_name]["batches"][batch_name] = batch_schedule

            result = {
                "metadata": {
                    "academic_year": USER_CONFIG["academic_year"],
                    "term": USER_CONFIG["term"],
                    "department": department,
                    "institute": USER_CONFIG["institute"],
                    "location": USER_CONFIG["location"]
                },
                "timetable": {"divisions": divisions_data}
            }

            LAST_TIMETABLE = result
            print("=== DEBUGGING: Success! ===")

            return jsonify({
                "status": "success",
                "metadata": result["metadata"],
                "timetable": result["timetable"]
            })
            
        except Exception as processing_error:
            print(f"PROCESSING ERROR: {str(processing_error)}")
            print(traceback.format_exc())
            return jsonify({"status": "error", "message": f"Output processing failed: {str(processing_error)}"}), 500

    except Exception as e:
        print("=== FULL ERROR TRACE ===")
        print(traceback.format_exc())
        return jsonify({"status": "error", "message": f"Server error: {str(e)}"}), 500


# ... rest of your routes remain the same ...

@app.route('/api/download/json', methods=['GET'])
def download_json():
    if not LAST_TIMETABLE:
        return jsonify({"status": "error", "message": "No timetable generated yet."}), 400
    return jsonify(LAST_TIMETABLE)


@app.route('/api/schema', methods=['POST'])
def preview_schema():
    try:
        input_data = request.json
        required_fields = ['university', 'department', 'subjects', 'faculty', 'rooms', 'divisions']
        for field in required_fields:
            if field not in input_data:
                return jsonify({"status": "error", "message": f"Missing {field}"}), 400

        schema = generate_schema(
            university=input_data['university'],
            department=input_data['department'],
            divisions=input_data['divisions'],
            subjects=input_data['subjects'],
            faculty=input_data['faculty'],
            rooms=input_data['rooms'],
            mentor_batches=input_data.get('mentor_batches', [])
        )
        return jsonify(schema)
    except Exception as e:
        print(f"Schema preview error: {str(e)}")
        print(traceback.format_exc())
        return jsonify({"status": "error", "message": str(e)}), 500


if __name__ == '__main__':
    app.run(debug=True, port=5000)